import "server-only";
import { createClient, type Client, type InValue } from "@libsql/client";

// Turso (SQLite). En Vercel la integración carga TURSO_DATABASE_URL y
// TURSO_AUTH_TOKEN; en local alcanza con TURSO_DATABASE_URL=file:local.db. Sin
// base el sitio público funciona con los valores por defecto y /admin avisa.
export function hasDatabase() {
  return Boolean(process.env.TURSO_DATABASE_URL);
}

const SCHEMA = [
  `create table if not exists settings (
    key text primary key,
    value text not null, -- JSON
    updated_at text not null
  )`,
  // autoincrement: el número de un presupuesto no se vuelve a usar nunca.
  `create table if not exists quotes (
    id integer primary key autoincrement,
    created_at text not null, -- ISO, en UTC
    updated_at text not null,
    status text not null default 'nuevo',
    customer_name text not null,
    customer_phone text not null,
    search text not null, -- nombre y teléfono sin acentos ni mayúsculas
    event_date text, -- yyyy-mm-dd
    details text not null, -- JSON
    final_price integer,
    deposit integer,
    notes text not null default ''
  )`,
  "create index if not exists quotes_status_idx on quotes (status, id desc)",
  // Fotos subidas desde el panel. Ya llegan achicadas (unos 200 KB cada una),
  // así que entran en la misma base y no hace falta otro servicio.
  `create table if not exists photos (
    id text primary key,
    type text not null,
    bytes blob not null,
    created_at text not null
  )`,
  `create table if not exists push_keys (
    id integer primary key,
    public_key text not null,
    private_key text not null
  )`,
  `create table if not exists push_devices (
    endpoint text primary key,
    p256dh text not null,
    auth text not null,
    session text not null,
    created_at text not null
  )`,
  // Cuántas veces por día se tocó o se jugó cada juego (ver gameEvents.ts).
  `create table if not exists game_events (
    day text not null, -- yyyy-mm-dd, en Argentina
    event text not null,
    game_id text not null,
    count integer not null,
    primary key (day, event, game_id)
  )`,
  "create table if not exists rate_events (key text not null, at integer not null)", // segundos
  "create index if not exists rate_events_idx on rate_events (key, at)",
];

// En desarrollo el módulo se recarga con cada cambio: se guarda en globalThis
// para no abrir una conexión nueva cada vez.
const globalDb = globalThis as unknown as { brClient?: Client; brReady?: Promise<unknown> };

function getClient() {
  if (!process.env.TURSO_DATABASE_URL) throw new Error("Falta TURSO_DATABASE_URL");
  return (globalDb.brClient ??= createClient({
    url: process.env.TURSO_DATABASE_URL,
    authToken: process.env.TURSO_AUTH_TOKEN,
    // Turso va por HTTP y Next guarda en caché los fetch: sin esto, una consulta
    // repetida podría devolver datos viejos.
    fetch: (input: RequestInfo | URL, init?: RequestInit) => fetch(input, { ...init, cache: "no-store" }),
  }));
}

/** Ejecuta una consulta. Los valores van siempre en `args`, nunca en el texto. */
export async function query<T = unknown>(sql: string, args: InValue[] = []): Promise<T[]> {
  const client = getClient();
  globalDb.brReady ??= client.batch(SCHEMA, "write").catch((error) => {
    globalDb.brReady = undefined; // que el próximo pedido reintente
    throw error;
  });
  await globalDb.brReady;
  const { columns, rows } = await client.execute({ sql, args });
  return rows.map((row) => Object.fromEntries(columns.map((name, i) => [name, row[i]])) as T);
}

export const now = () => new Date().toISOString();
