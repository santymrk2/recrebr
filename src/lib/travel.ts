// Costo de traslado: km aproximados del depósito a la localidad, por precio por
// km. Este archivo no toca los datos, así que se puede importar desde el cliente.

export type TravelConfig = {
  originLabel: string;
  // Desde dónde se miden los km. null = la zona por defecto (ver localities.ts).
  originLat: number | null;
  originLng: number | null;
  // En pesos. 0 = todavía no se definió: el traslado queda "a cotizar".
  costPerKm: number;
  // Primeros km que no se cobran.
  freeKm: number;
  // true = se cobra ida y vuelta.
  roundTrip: boolean;
  // Km corregidos a mano en el panel, por id de localidad.
  kmOverrides: Record<string, number>;
};

// Código INDEC de cada provincia donde se cotiza.
export const PROVINCES = [
  { id: "06", name: "Buenos Aires" },
  { id: "02", name: "Ciudad de Buenos Aires" },
  { id: "14", name: "Córdoba" },
  { id: "30", name: "Entre Ríos" },
  { id: "42", name: "La Pampa" },
  { id: "62", name: "Río Negro" },
  { id: "82", name: "Santa Fe" },
] as const;

/** Localidad tal como la manda /api/localidades. `km` es solo de ida. */
export type Locality = {
  id: string;
  name: string;
  /** Partido o departamento. Vacío en los barrios de la Ciudad. */
  area: string;
  km: number;
  /** Solo si `km` se corrigió a mano: el que calcula el programa. */
  estimatedKm?: number;
  /** null = a cotizar. */
  travelCost: number | null;
};

// Lugar elegido por el cliente. `km` y `travelCost` en null = a cotizar.
export type EventLocation = {
  localityId: string;
  locality: string;
  street: string;
  address: string;
  km: number | null;
  travelCost: number | null;
};

// Sin dirección de salida no se toman pedidos: la calculadora queda cerrada.
export const hasOrigin = (travel: TravelConfig) => travel.originLabel.trim() !== "";

/** Los dos primeros dígitos del id de una localidad son los de su provincia. */
export const provinceOf = (localityId: string) => PROVINCES.find((p) => p.id === localityId.slice(0, 2));

export function calcTravelCost(km: number | null, travel: TravelConfig): number | null {
  if (km === null || !(travel.costPerKm > 0)) return null;
  const charged = Math.max(0, km - travel.freeKm) * (travel.roundTrip ? 2 : 1);
  return Math.round(charged * travel.costPerKm);
}

export function formatAddress(street: string, { id, name, area }: Pick<Locality, "id" | "name" | "area">) {
  const parts = [street.trim(), name, area !== name && area, provinceOf(id)?.name];
  return parts.filter(Boolean).join(", ");
}

/** La dirección es obligatoria: alcanza con una calle o el nombre del lugar. */
export const hasStreet = (street: string) => street.trim().length >= 3;

/** Para buscar sin importar mayúsculas ni tildes. */
export const searchable = (text: string) =>
  text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

const ABBREVIATIONS: Record<string, string> = {
  alte: "almirante", cnel: "coronel", gdor: "gobernador", gob: "gobernador", gral: "general", ing: "ingeniero",
  pte: "presidente", sta: "santa", sto: "santo", tte: "teniente",
};

// Además, sin puntos y con las abreviaturas completas: "gral. pacheco", "jose c paz".
const searchableName = (text: string) =>
  searchable(text)
    .replace(/\./g, " ")
    .split(/\s+/)
    .map((word) => (Object.hasOwn(ABBREVIATIONS, word) ? ABBREVIATIONS[word] : word))
    .join(" ")
    .trim();

/** Primero las que empiezan con lo escrito; al final, las que coinciden por partido. */
export function searchLocalities<T extends Pick<Locality, "name" | "area">>(list: T[], query: string): T[] {
  const text = searchableName(query);
  if (!text) return list;
  const rank = ({ name, area }: T) => {
    const clean = searchableName(name);
    if (clean === text) return 0;
    if (clean.startsWith(text)) return 1;
    if (clean.includes(` ${text}`)) return 2;
    if (clean.includes(text)) return 3;
    return searchableName(area).includes(text) ? 4 : 5;
  };
  return list
    .map((item) => ({ item, rank: rank(item) }))
    .filter((row) => row.rank < 5)
    .sort((a, b) => a.rank - b.rank)
    .map((row) => row.item);
}

export function formatKm(km: number) {
  return `${km.toLocaleString("es-AR", { maximumFractionDigits: 1 })} km`;
}
