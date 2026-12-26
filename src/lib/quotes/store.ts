import "server-only";
import { db } from "@/lib/db";
import type { Quote, QuoteDetails, QuoteStatus } from "./types";

const COLUMNS = `
  id, created_at as "createdAt", status, customer_name as "customerName",
  customer_phone as "customerPhone", event_date::text as "eventDate", details,
  final_price as "finalPrice", deposit, notes`;

type Row = Omit<Quote, "createdAt"> & { createdAt: Date };
const toQuote = (row: Row): Quote => ({ ...row, createdAt: row.createdAt.toISOString() });

export async function createQuote(input: {
  customerName: string; customerPhone: string; eventDate: string | null; details: QuoteDetails;
}) {
  const sql = await db();
  const [row] = await sql<{ id: number }[]>`
    insert into quotes (customer_name, customer_phone, event_date, details)
    values (${input.customerName}, ${input.customerPhone}, ${input.eventDate}, ${sql.json(input.details as never)})
    returning id`;
  return row.id;
}

export async function listQuotes(filter: { status?: QuoteStatus; search?: string } = {}) {
  const sql = await db();
  const term = `%${(filter.search ?? "").replace(/[\\%_]/g, "\\$&")}%`;
  const rows = await sql<Row[]>`
    select ${sql.unsafe(COLUMNS)} from quotes
    where ${filter.status ? sql`status = ${filter.status}` : sql`true`}
      and (customer_name ilike ${term} or customer_phone ilike ${term})
    order by created_at desc limit 300`;
  return rows.map(toQuote);
}

export async function getQuote(id: number) {
  const sql = await db();
  const [row] = await sql<Row[]>`select ${sql.unsafe(COLUMNS)} from quotes where id = ${id}`;
  return row ? toQuote(row) : null;
}

export async function updateQuote(
  id: number,
  changes: { status: QuoteStatus; finalPrice: number | null; deposit: number | null; notes: string },
) {
  const sql = await db();
  await sql`
    update quotes set status = ${changes.status}, final_price = ${changes.finalPrice},
      deposit = ${changes.deposit}, notes = ${changes.notes}, updated_at = now()
    where id = ${id}`;
}

export async function setQuoteStatus(id: number, status: QuoteStatus) {
  const sql = await db();
  await sql`update quotes set status = ${status}, updated_at = now() where id = ${id}`;
}

export async function countByStatus() {
  const sql = await db();
  const rows = await sql<{ status: QuoteStatus; n: number }[]>`
    select status, count(*)::int as n from quotes group by status`;
  return Object.fromEntries(rows.map((r) => [r.status, r.n])) as Partial<Record<QuoteStatus, number>>;
}

export async function getSummary() {
  const sql = await db();
  const [totals] = await sql<{ open: number; month: number; owed: number }[]>`
    with q as (
      select *, coalesce(final_price, (details->>'total')::numeric) as amount,
        (now() at time zone 'America/Argentina/Buenos_Aires')::date as today
      from quotes)
    select
      coalesce(sum(amount) filter (where status in ('nuevo','contactado','enviado')), 0)::float8 as open,
      coalesce(sum(amount) filter (where status in ('confirmado','realizado')
        and date_trunc('month', event_date) = date_trunc('month', today)), 0)::float8 as month,
      coalesce(sum(greatest(amount - coalesce(deposit, 0), 0)) filter (where status = 'confirmado'), 0)::float8 as owed
    from q`;
  const upcoming = await sql<Row[]>`
    select ${sql.unsafe(COLUMNS)} from quotes
    where status = 'confirmado'
      and event_date >= (now() at time zone 'America/Argentina/Buenos_Aires')::date
    order by event_date limit 6`;
  return { ...totals, upcoming: upcoming.map(toQuote) };
}
