export const formatPrice = (n: number) => `$${Math.round(n).toLocaleString("es-AR")}`;

export function formatDuration(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h ? `${h} h` : "", m ? `${m} min` : ""].filter(Boolean).join(" ");
}

/** "2027-01-16" → "sáb, 16 ene 2027". */
export function formatDay(day: string) {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("es-AR", {
    weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
  });
}

export function formatMoment(iso: string) {
  return new Date(iso).toLocaleString("es-AR", {
    day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
    timeZone: "America/Argentina/Buenos_Aires",
  });
}
