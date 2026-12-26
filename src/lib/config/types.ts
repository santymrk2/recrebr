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

export type GameMode = { name: string; pricePerHour: number };

export type GameConfig = {
  /** Slug estable: es la referencia que guardan los presupuestos. */
  id: string;
  name: string;
  tagline: string;
  detail: string;
  tone: Tone;
  photo?: { src: string; alt: string };
  category: CategoryId;
  /** Se muestra en el catálogo de la home. */
  inCatalog: boolean;
  /** Se puede elegir en el cotizador. */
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

export type TravelConfig = {
  originLabel: string;
  originLat: number | null;
  originLng: number | null;
  /** ARS por km. 0 = sin definir: el traslado queda "a cotizar". */
  costPerKm: number;
  /** Km que no se cobran. */
  freeKm: number;
  /** Cobrar ida y vuelta. */
  roundTrip: boolean;
};

export type SiteConfig = {
  games: GameConfig[];
  pricing: PricingConfig;
  travel: TravelConfig;
};
