import "server-only";
import { now, query } from "@/lib/db";
import type { Quote, QuoteDetails, QuoteStatus } from "./types";

const COLUMNS = `
  id, created_at as createdAt, status, customer_name as customerName,
  customer_phone as customerPhone, event_date as eventDate, details,
  final_price as finalPrice, deposit, notes`;

type Row = Omit<Quote, "details"> & { details: string };
const toQuote = (row: Row): Quote => ({ ...row, details: JSON.parse(row.details) });

// SQLite solo ignora mayúsculas en letras sin acento: se guarda y se busca así.
const normalize = (text: string) =>
  text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export async function createQuote(input: {
  customerName: string; customerPhone: string; eventDate: string | null; details: QuoteDetails;
}) {
  const at = now();
  const [row] = await query<{ id: number }>(
    `insert into quotes (created_at, updated_at, customer_name, customer_phone, search, event_date, details)
     values (?, ?, ?, ?, ?, ?, ?) returning id`,
    [
      at, at, input.customerName, input.customerPhone,
      normalize(`${input.customerName} ${input.customerPhone} ${input.customerPhone.replace(/\D/g, "")}`),
      input.eventDate, JSON.stringify(input.details),
    ],
  );
  return row.id;
}

export async function listQuotes(filter: { status?: QuoteStatus; search?: string } = {}) {
  const term = `%${normalize(filter.search ?? "").replace(/[\\%_]/g, "\\$&")}%`;
  const rows = await query<Row>(
    `select ${COLUMNS} from quotes
     where (?1 is null or status = ?1) and search like ?2 escape '\\'
     order by id desc limit 300`,
    [filter.status ?? null, term],
  );
  return rows.map(toQuote);
}

export async function getQuote(id: number) {
  const [row] = await query<Row>(`select ${COLUMNS} from quotes where id = ?`, [id]);
  return row ? toQuote(row) : null;
}

export async function updateQuote(
  id: number,
  changes: { status: QuoteStatus; finalPrice: number | null; deposit: number | null; notes: string },
) {
  await query(
    "update quotes set status = ?, final_price = ?, deposit = ?, notes = ?, updated_at = ? where id = ?",
    [changes.status, changes.finalPrice, changes.deposit, changes.notes, now(), id],
  );
}

export async function setQuoteStatus(id: number, status: QuoteStatus) {
  await query("update quotes set status = ?, updated_at = ? where id = ?", [status, now(), id]);
}

export async function countByStatus() {
  const rows = await query<{ status: QuoteStatus; n: number }>(
    "select status, count(*) as n from quotes group by status",
  );
  return Object.fromEntries(rows.map((r) => [r.status, r.n])) as Partial<Record<QuoteStatus, number>>;
}

export async function listUpcoming() {
  // en-CA escribe la fecha como yyyy-mm-dd.
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });
  const rows = await query<Row>(
    `select ${COLUMNS} from quotes where status = 'confirmado' and event_date >= ? order by event_date limit 6`,
    [today],
  );
  return rows.map(toQuote);
}
