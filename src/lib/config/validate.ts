import {
  BENEFIT_KINDS, CATEGORIES, TONES,
  type GameConfig, type Photo, type PricingConfig, type Review, type SiteConfig, type Tone, type TravelConfig,
} from "./types";
import { cleanReelUrl, MAX_REELS } from "@/lib/instagram";
import { findPlace } from "@/lib/localities";
import { slugify } from "@/lib/slug";

// Los datos llegan del navegador como JSON: se revisa cada campo y se arma un
// objeto nuevo, sin copiar nada que no se conozca.
export class ConfigError extends Error {}

type Raw = Record<string, unknown>;
const isObject = (v: unknown): v is Raw => typeof v === "object" && v !== null && !Array.isArray(v);

function text(value: unknown, field: string, max: number, required = false) {
  const clean = typeof value === "string" ? value.trim() : "";
  if (required && !clean) throw new ConfigError(`Completá ${field}.`);
  if (clean.length > max) throw new ConfigError(`${field}: máximo ${max} caracteres.`);
  return clean;
}

function number(value: unknown, field: string, min: number, max: number) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) {
    throw new ConfigError(`${field}: tiene que ser un número entre ${min} y ${max.toLocaleString("es-AR")}.`);
  }
  return value;
}

function list(value: unknown, field: string, max: number) {
  if (!Array.isArray(value) || value.length > max) throw new ConfigError(`${field}: lista inválida.`);
  return value.map((item) => (isObject(item) ? item : {}));
}

function parsePhoto(value: unknown, gameName: string): Photo | undefined {
  if (!isObject(value) || typeof value.src !== "string") return undefined;
  if (!/^\/(games|fotos)\/[\w-]+(\.\w+)?$/.test(value.src)) return undefined;
  return { src: value.src, alt: text(value.alt, `${gameName}: descripción de la foto`, 200) || gameName };
}

function parseReels(value: unknown, gameName: string) {
  const links = Array.isArray(value) ? value.filter((link): link is string => typeof link === "string" && !!link.trim()) : [];
  if (links.length > MAX_REELS) throw new ConfigError(`${gameName}: máximo ${MAX_REELS} reels.`);
  const clean = links.map((link) => {
    const url = cleanReelUrl(link);
    if (!url) throw new ConfigError(`${gameName}: “${link.trim().slice(0, 60)}” no es el link de un reel. Abrí el reel y copiá su link.`);
    return url;
  });
  return [...new Set(clean)];
}

const MAX_PRICE = 100_000_000;

export function parseGames(input: unknown): GameConfig[] {
  const used = new Set<string>();
  const rows = list(input, "Juegos", 200);
  // Primero los ids que ya existen: un juego nuevo no puede quedarse con uno.
  for (const row of rows) if (typeof row.id === "string") used.add(row.id);
  const seen = new Set<string>();
  return rows.map((row) => {
    const name = text(row.name, "el nombre del juego", 80, true);
    let id = typeof row.id === "string" ? row.id : "";
    if (!/^[a-z0-9-]{1,100}$/.test(id)) {
      const base = slugify(name) || "juego";
      id = base;
      for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
      used.add(id);
    }
    if (seen.has(id)) throw new ConfigError(`${name}: el juego está repetido.`);
    seen.add(id);
    const category = CATEGORIES.find((c) => c.id === row.category)?.id;
    if (!category) throw new ConfigError(`${name}: elegí una categoría.`);
    const tone = typeof row.tone === "string" && Object.hasOwn(TONES, row.tone) ? (row.tone as Tone) : "orange";
    const photo = parsePhoto(row.photo, name);
    const gallery = list(row.gallery ?? [], `${name}: fotos`, 12)
      .map((item) => parsePhoto(item, name))
      .filter((item): item is Photo => item !== undefined && item.src !== photo?.src);
    const reels = parseReels(row.reels, name);
    const description = text(row.description, `${name}: descripción`, 2000);
    const modes = list(row.modes, `${name}: precios`, 10).map((mode) => {
      const includes = text(mode.description, `${name}: qué incluye la modalidad`, 200);
      return {
        name: text(mode.name, `el nombre de cada modalidad de ${name}`, 40, true),
        pricePerHour: Math.round(number(mode.pricePerHour, `${name}: precio por hora`, 1, MAX_PRICE)),
        ...(includes ? { description: includes } : {}),
      };
    });
    if (new Set(modes.map((m) => m.name)).size !== modes.length) {
      throw new ConfigError(`${name}: hay dos modalidades con el mismo nombre.`);
    }
    return {
      id, name,
      tagline: text(row.tagline, `${name}: bajada`, 160),
      detail: text(row.detail, `${name}: detalle`, 120),
      tone,
      ...(photo ? { photo } : {}),
      ...(gallery.length ? { gallery } : {}),
      // También vacía: así se sabe que se quitaron y no vuelven los iniciales.
      reels,
      ...(description ? { description } : {}),
      category,
      inCatalog: row.inCatalog === true,
      inCalculator: row.inCalculator === true,
      modes,
    };
  });
}

export function parsePricing(input: unknown): PricingConfig {
  if (!isObject(input)) throw new ConfigError("Datos inválidos.");
  if (!Array.isArray(input.durations) || !input.durations.length || input.durations.length > 8) {
    throw new ConfigError("Cargá entre 1 y 8 duraciones.");
  }
  const durations = input.durations.map((d) => Math.round(number(d, "Duración en minutos", 15, 1440)));
  const benefits = list(input.benefits, "Beneficios", 10).map((b) => {
    const kind = BENEFIT_KINDS.find((k) => k === b.kind);
    if (!kind) throw new ConfigError("Elegí el tipo de cada beneficio.");
    const label = text(b.label, "el nombre del beneficio", 100, true);
    return {
      above: Math.round(number(b.above, `${label}: monto`, 0, MAX_PRICE)),
      label,
      short: text(b.short, `${label}: nombre corto`, 40) || label,
      kind,
      ...(kind === "freeTravel" && b.maxKm != null
        ? { maxKm: number(b.maxKm, `${label}: km`, 0, 2000) } : {}),
    };
  });
  return {
    comboDiscountPct: number(input.comboDiscountPct, "Descuento", 0, 100),
    durations: [...new Set(durations)].sort((a, b) => a - b),
    benefits: benefits.sort((a, b) => a.above - b.above),
  };
}

function parseOrigin({ originLat: lat, originLng: lng }: Raw) {
  if (lat === null && lng === null) return { originLat: null, originLng: null };
  const inArgentina =
    typeof lat === "number" && lat > -56 && lat < -21 && typeof lng === "number" && lng > -74 && lng < -53;
  if (!inArgentina) throw new ConfigError("Coordenadas: copialas de Google Maps, por ejemplo -34.6037, -58.3816.");
  return { originLat: lat, originLng: lng };
}

export function parseTravel(input: unknown): TravelConfig {
  if (!isObject(input)) throw new ConfigError("Datos inválidos.");
  return {
    originLabel: text(input.originLabel, "Dirección", 250),
    ...parseOrigin(input),
    costPerKm: number(input.costPerKm, "Costo por km", 0, 1_000_000),
    freeKm: number(input.freeKm, "Km sin cargo", 0, 2000),
    roundTrip: input.roundTrip === true,
    kmOverrides: Object.fromEntries(
      Object.entries(isObject(input.kmOverrides) ? input.kmOverrides : {}).flatMap(([id, km]) => {
        const place = findPlace(id);
        return place ? [[id, number(km, `Km a ${place.name}`, 0, 5000)]] : [];
      }),
    ),
  };
}

export function parseReviews(input: unknown): Review[] {
  const seen = new Set<string>();
  return list(input, "Reseñas", 60).map((row, index) => {
    const name = text(row.name, "el nombre en cada reseña", 60, true);
    let id = typeof row.id === "string" && /^[a-z0-9-]{1,40}$/.test(row.id) ? row.id : `r-${index}`;
    while (seen.has(id)) id = `${id}-2`;
    seen.add(id);
    return {
      id,
      name,
      event: text(row.event, `Reseña de ${name}: evento`, 80),
      text: text(row.text, `el texto de la reseña de ${name}`, 400, true),
    };
  });
}

export const parsers: { [K in keyof SiteConfig]: (input: unknown) => SiteConfig[K] } = {
  games: parseGames, pricing: parsePricing, travel: parseTravel, reviews: parseReviews,
};
