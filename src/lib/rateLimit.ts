import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { db } from "@/lib/db";

// Clave por acción + IP. Se guarda un hash, no la IP.
export function clientKey(action: string) {
  const h = headers();
  const ip = h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  return `${action}:${createHash("sha256").update(ip).digest("hex").slice(0, 32)}`;
}

/** Registra un intento y devuelve false si ya se superó el máximo. */
export async function allowAttempt(key: string, max: number, windowMinutes: number) {
  const sql = await db();
  await sql`delete from rate_events where at < now() - interval '1 day'`;
  // Se registra antes de contar, así varios pedidos simultáneos no se cuelan.
  await sql`insert into rate_events (key) values (${key})`;
  const [row] = await sql<{ n: number }[]>`
    select count(*)::int as n from rate_events
    where key = ${key} and at > now() - ${windowMinutes} * interval '1 minute'`;
  return row.n <= max;
}

export async function clearAttempts(key: string) {
  const sql = await db();
  await sql`delete from rate_events where key = ${key}`;
}
