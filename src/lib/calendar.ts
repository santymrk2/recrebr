// Fechas como texto yyyy-mm-dd: se comparan con < y >, y se calculan en UTC para
// que ningún huso horario las corra un día.

const parse = (date: string) => new Date(`${date}T00:00:00Z`);
const toDate = (date: Date) => date.toISOString().slice(0, 10);

export function todayLocal() {
  const now = new Date();
  return toDate(new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())));
}

export function addDays(date: string, days: number) {
  const next = parse(date);
  next.setUTCDate(next.getUTCDate() + days);
  return toDate(next);
}

/** Mismo día de otro mes, o el último si ese mes es más corto. */
export function addMonths(date: string, months: number) {
  const next = parse(date);
  const day = next.getUTCDate();
  next.setUTCDate(1);
  next.setUTCMonth(next.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
  next.setUTCDate(Math.min(day, lastDay));
  return toDate(next);
}

/** Lunes = 0, domingo = 6. */
export const weekday = (date: string) => (parse(date).getUTCDay() + 6) % 7;

/** El mes de esa fecha en semanas de lunes a domingo; null = día de otro mes.
 *  Siempre son 6 semanas, para que la altura no cambie de un mes a otro. */
export function monthWeeks(date: string): (string | null)[][] {
  const first = `${date.slice(0, 7)}-01`;
  const start = addDays(first, -weekday(first));
  return Array.from({ length: 6 }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => {
      const cell = addDays(start, week * 7 + day);
      return cell.slice(0, 7) === date.slice(0, 7) ? cell : null;
    }),
  );
}

const format = (date: string, options: Intl.DateTimeFormatOptions) =>
  parse(date).toLocaleDateString("es-AR", { ...options, timeZone: "UTC" });

/** "enero de 2027" */
export const formatMonth = (date: string) => format(date, { month: "long", year: "numeric" });

/** "sábado, 16 de enero de 2027" */
export const formatLongDay = (date: string) =>
  format(date, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
