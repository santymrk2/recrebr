/**
 * Teléfono del cliente en formato internacional, o null si no alcanza para
 * escribirle. Sin otro código de país se toma como argentino: acepta las formas
 * comunes de escribirlo (0, 9 y 15 de más, +54 repetido) y exige el código de área.
 */
export function normalizePhone(text: string): string | null {
  const clean = text.trim().replace(/^00/, "+");
  let digits = clean.replace(/\D/g, "");
  if (clean.startsWith("+") && !digits.startsWith("54")) {
    return /^[1-9]\d{7,14}$/.test(digits) ? `+${digits}` : null;
  }
  digits = digits.replace(/^(54)+/, "").replace(/^0/, "").replace(/^9/, "").replace(/^0/, "");
  // El 15 va entre el código de área (2 a 4 números) y el resto: 11 15 2345 6789.
  if (digits.length === 12) digits = digits.replace(/^(11|[23]\d{2,3}?)15/, "$1");
  if (!/^(11|[23]\d)\d{8}$/.test(digits)) return null;
  return `+54 ${digits.replace(/^(11)(\d{4})(\d{4})$/, "$1 $2 $3")}`;
}
