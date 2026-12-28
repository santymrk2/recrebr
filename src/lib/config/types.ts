import type { TravelConfig } from "@/lib/travel";

// Todo lo que se edita desde /admin. Sin imports de servidor: estos tipos se
// pueden usar tanto en componentes de cliente como de servidor.

export const CATEGORIES = [
  { id: "accion", name: "Acción y competencia" },
  { id: "futbol", name: "Fútbol recreativo" },
  { id: "xl", name: "Juegos clásicos XL" },
  { id: "agua", name: "Juegos acuáticos" },
  { id: "infantil", name: "Recreación infantil" },
  { id: "custom", name: "Experiencias a medida" },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]["id"];

export const TONES = {
  orange: "#ff7a00",
  blue: "#00b4d8",
  yellow: "#ffca05",
  pink: "#ff5095",
  green: "#32a875",
  purple: "#7652b7",
  red: "#f24e3f",
  aqua: "#00b7ac",
} as const;

export type Tone = keyof typeof TONES;

/** Color de cada categoría en la calculadora y en la isla 3D. */
export const CATEGORY_TONES: Record<CategoryId, Tone> = {
  accion: "orange",
  futbol: "green",
  xl: "purple",
  agua: "blue",
  infantil: "pink",
  custom: "aqua",
};

/** `src` es siempre una ruta del sitio: /games/… o /fotos/<id> (subida en /admin). */
export type Photo = { src: string; alt: string };

export type GameMode = {
  name: string;
  pricePerHour: number;
  /** Qué incluye. Sin texto, la calculadora no muestra el ícono de info. */
  description?: string;
};

export type GameConfig = {
  /** Slug estable: es la referencia que guardan los presupuestos. */
  id: string;
  name: string;
  tagline: string;
  detail: string;
  tone: Tone;
  /** Portada. No se repite en `gallery`. */
  photo?: Photo;
  /** Más fotos para la ficha de detalle. */
  gallery?: Photo[];
  /** Link a un post o reel con el juego en acción. */
  instagramUrl?: string;
  /** Texto largo para la ficha de detalle. */
  description?: string;
  category: CategoryId;
  /** Se muestra en el catálogo de la home. */
  inCatalog: boolean;
  /** Se puede elegir en la calculadora. */
  inCalculator: boolean;
  /** Precios por hora en ARS. Lista vacía = "a cotizar". */
  modes: GameMode[];
};

export const BENEFIT_KINDS = ["gift", "extraMinutes", "freeTravel"] as const;

export type Benefit = {
  /** Se desbloquea cuando el total SUPERA este monto. */
  above: number;
  label: string;
  short: string;
  kind: (typeof BENEFIT_KINDS)[number];
  /** Solo para "freeTravel": distancia máxima del beneficio, en km. */
  maxKm?: number;
};

export type PricingConfig = {
  /** Descuento desde el segundo juego (el más caro va a precio completo). */
  comboDiscountPct: number;
  /** Duraciones que se ofrecen, en minutos. */
  durations: number[];
  benefits: Benefit[];
};

/** Lo que escribió un cliente. `event` es opcional: "Cumpleaños en Olivos". */
export type Review = { id: string; name: string; event: string; text: string };

export type { TravelConfig };

export type SiteConfig = {
  games: GameConfig[];
  pricing: PricingConfig;
  travel: TravelConfig;
  reviews: Review[];
};
