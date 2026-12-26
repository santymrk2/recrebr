import "server-only";
import postgres from "postgres";

// Postgres (Neon, Supabase o cualquier otro) vía DATABASE_URL. Sin esa variable
// el sitio público funciona con los valores por defecto y /admin avisa que
// falta conectar la base.
export function hasDatabase() {
  return Boolean(process.env.DATABASE_URL);
}

type Sql = ReturnType<typeof postgres>;

// En desarrollo el módulo se recarga con cada cambio: se guarda en globalThis
// para no abrir una conexión nueva cada vez.
const globalDb = globalThis as unknown as { brSql?: Sql; brReady?: Promise<void> };

async function createSchema(sql: Sql) {
  await sql.begin(async (tx) => {
    // Dos instancias arrancando a la vez no pueden crear las tablas en paralelo.
    await tx`select pg_advisory_xact_lock(726273)`;
    await tx`
      create table if not exists settings (
        key text primary key,
        value jsonb not null,
        updated_at timestamptz not null default now()
      )`;
    await tx`
      create table if not exists quotes (
        id integer generated always as identity primary key,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now(),
        status text not null default 'nuevo',
        customer_name text not null,
        customer_phone text not null,
        event_date date,
        details jsonb not null,
        final_price integer,
        deposit integer,
        notes text not null default ''
      )`;
    await tx`create index if not exists quotes_status_idx on quotes (status, created_at desc)`;
    // Fotos subidas desde el panel. Ya llegan achicadas (unos 200 KB cada una),
    // así que entran en la misma base y no hace falta otro servicio.
    await tx`
      create table if not exists photos (
        id text primary key,
        type text not null,
        bytes bytea not null,
        created_at timestamptz not null default now()
      )`;
    await tx`
      create table if not exists push_keys (
        id integer primary key,
        public_key text not null,
        private_key text not null
      )`;
    await tx`
      create table if not exists push_devices (
        endpoint text primary key,
        p256dh text not null,
        auth text not null,
        session text not null,
        created_at timestamptz not null default now()
      )`;
    await tx`
      create table if not exists rate_events (
        key text not null,
        at timestamptz not null default now()
      )`;
    await tx`create index if not exists rate_events_idx on rate_events (key, at)`;
  });
}

export async function db(): Promise<Sql> {
  if (!process.env.DATABASE_URL) throw new Error("Falta DATABASE_URL");
  // prepare: false para funcionar detrás de un pooler (pgbouncer).
  globalDb.brSql ??= postgres(process.env.DATABASE_URL, {
    max: 3,
    idle_timeout: 20,
    connect_timeout: 10,
    prepare: false,
    onnotice: () => {},
  });
  const sql = globalDb.brSql;
  globalDb.brReady ??= createSchema(sql).catch((error) => {
    globalDb.brReady = undefined; // que el próximo pedido reintente
    throw error;
  });
  await globalDb.brReady;
  return sql;
}
