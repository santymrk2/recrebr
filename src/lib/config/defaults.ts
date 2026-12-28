import { games as catalogGames } from "@/components/games.data";
import { slugify } from "@/lib/slug";
import { withInitialReels } from "./initialReels";
import type { CategoryId, GameConfig, GameMode, SiteConfig, Tone } from "./types";

// Valores iniciales: rigen hasta que se guarda algo desde /admin, y también si
// la base de datos no está configurada.

const modes = (...list: [string, number][]): GameMode[] =>
  list.map(([name, pricePerHour]) => ({ name, pricePerHour }));

// Categoría y precios de los juegos que ya están en el catálogo de la home.
const catalogExtras: Record<string, { category: CategoryId; modes?: GameMode[] }> = {
  "gel-blaster": {
    category: "accion",
    modes: modes(["Básico", 275000], ["Medio", 350000], ["Pro", 450000]),
  },
  sumo: { category: "accion" },
  torpedo: { category: "accion" },
  "dinos-inflables": { category: "infantil" },
  "jenga-xl": { category: "xl" },
  "balance-xl": { category: "xl" },
  "4-en-linea": { category: "xl" },
  "quien-soy": { category: "xl" },
  "basquet-pileta": { category: "agua" },
  "voley-pileta": { category: "agua" },
  "arco-pileta": { category: "agua" },
  "tejo-pileta": { category: "agua" },
  "combo-a-medida": { category: "custom" },
};

// Juegos que hoy solo están en la calculadora (sin foto en el catálogo).
function calculatorOnly(
  name: string,
  category: CategoryId,
  tone: Tone,
  tagline: string,
  gameModes: GameMode[] = [],
): GameConfig {
  return {
    id: slugify(name),
    name,
    tagline,
    detail: "",
    tone,
    category,
    inCatalog: false,
    inCalculator: true,
    modes: gameModes,
  };
}

const defaultGames: GameConfig[] = [
  ...catalogGames.map((game): GameConfig => {
    const id = slugify(game.name);
    const extra = catalogExtras[id];
    return {
      id,
      name: game.name,
      tagline: game.tagline,
      detail: game.detail,
      tone: game.tone as Tone,
      ...(game.photo ? { photo: game.photo } : {}),
      ...(game.gallery ? { gallery: game.gallery } : {}),
      ...(game.reels ? { reels: game.reels } : {}),
      ...(game.description ? { description: game.description } : {}),
      category: extra?.category ?? "custom",
      inCatalog: true,
      inCalculator: true,
      modes: extra?.modes ?? [],
    };
  }),
  calculatorOnly("Laser Shot", "accion", "purple", "Combate láser sin contacto ni proyectiles",
    modes(["Básico", 250000], ["Tradicional", 350000], ["Pro", 620000])),
  calculatorOnly("Gladiadores", "accion", "orange", "Duelo de equilibrio sobre plataforma inflable"),
  calculatorOnly("Toro mecánico", "accion", "red", "¿Quién aguanta más arriba del toro?"),
  calculatorOnly("Carrera de obstáculos", "accion", "blue", "Circuito inflable para competir de a dos"),
  calculatorOnly("Burbu Fútbol", "futbol", "green", "Fútbol dentro de burbujas inflables",
    modes(["Básico", 350000], ["Medio", 450000], ["Pro", 550000])),
  calculatorOnly("Fútbol Pool", "futbol", "aqua", "Pool gigante jugado con los pies",
    modes(["Única", 150000])),
  calculatorOnly("Hyperfútbol", "futbol", "yellow", "Cancha inflable cerrada, juego rápido",
    modes(["Única", 320000])),
  calculatorOnly("Plaza blanda", "infantil", "pink", "Espacio seguro para los más chiquitos"),
  calculatorOnly("Kermesse", "infantil", "yellow", "Juegos de feria con premios"),
  calculatorOnly("Animación y desafíos por equipos", "custom", "purple", "Coordinadores que guían toda la jornada"),
];

export const defaultConfig: SiteConfig = {
  games: defaultGames.map(withInitialReels),
  pricing: {
    comboDiscountPct: 20,
    durations: [60, 90, 120],
    benefits: [
      { above: 500000, label: "Arco inflable de puntería XL de regalo", short: "el regalo", kind: "gift" },
      { above: 600000, label: "30 minutos extra de juego", short: "+30 minutos", kind: "extraMinutes" },
      { above: 700000, label: "Traslado gratis (Pilar o hasta 15 km)", short: "traslado gratis", kind: "freeTravel", maxKm: 15 },
    ],
  },
  // El costo por km y el punto de partida los define el dueño en /admin.
  travel: {
    originLabel: "",
    originLat: null,
    originLng: null,
    costPerKm: 0,
    freeKm: 0,
    roundTrip: false,
    kmOverrides: {},
  },
  // Solo reseñas reales: las carga el dueño en /admin.
  reviews: [],
};
