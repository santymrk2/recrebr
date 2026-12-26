import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { query } from "@/lib/db";

// Clave por acción + IP. Se guarda un hash, no la IP.
export function clientKey(action: string) {
  const h = headers();
  const ip = h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  return `${action}:${createHash("sha256").update(ip).digest("hex").slice(0, 32)}`;
}

/** Registra un intento y devuelve false si ya se superó el máximo. */
export async function allowAttempt(key: string, max: number, windowMinutes: number) {
  const seconds = Math.floor(Date.now() / 1000);
  await query("delete from rate_events where at < ?", [seconds - 24 * 60 * 60]);
  // Se registra antes de contar, así varios pedidos simultáneos no se cuelan.
  await query("insert into rate_events (key, at) values (?, ?)", [key, seconds]);
  const [row] = await query<{ n: number }>("select count(*) as n from rate_events where key = ? and at > ?", [
    key,
    seconds - windowMinutes * 60,
  ]);
  return row.n <= max;
}

export async function clearAttempts(key: string) {
  await query("delete from rate_events where key = ?", [key]);
}
