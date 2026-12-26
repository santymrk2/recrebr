"use server";

import { revalidatePath } from "next/cache";
import { checkPassword, endSession, isAdmin, startSession } from "@/lib/auth";
import { ConfigError, parsers } from "@/lib/config/validate";
import { saveConfig } from "@/lib/config/store";
import type { SiteConfig } from "@/lib/config/types";
import { hasDatabase } from "@/lib/db";
import { allowAttempt, clearAttempts, clientKey } from "@/lib/rateLimit";
import { notify, removeDevice, saveDevice, type PushDevice } from "@/lib/push";
import { setQuoteStatus, updateQuote } from "@/lib/quotes/store";
import { STATUSES, type QuoteStatus } from "@/lib/quotes/types";

export type SaveResult = { ok: true } | { ok: false; error: string };

const EXPIRED: SaveResult = { ok: false, error: "La sesión venció. Volvé a entrar." };

// Entrar y salir cambian de página en el navegador y no con redirect(): dentro de
// una acción, Next busca la página nueva sin pasar por el subdominio y trae otra.
export async function login(_prev: { ok: boolean; error: string }, form: FormData) {
  if (!hasDatabase()) return { ok: false, error: "Falta conectar la base de datos." };
  const key = clientKey("login");
  if (!(await allowAttempt(key, 10, 15))) {
    return { ok: false, error: "Demasiados intentos. Esperá 15 minutos." };
  }
  if (!checkPassword(String(form.get("password") ?? ""))) return { ok: false, error: "La contraseña no es correcta." };
  await clearAttempts(key);
  startSession();
  return { ok: true, error: "" };
}

export async function logout() {
  endSession();
}

export async function saveSection(key: keyof SiteConfig, value: unknown): Promise<SaveResult> {
  if (!isAdmin()) return EXPIRED;
  if (!Object.hasOwn(parsers, key)) return { ok: false, error: "Sección desconocida." };
  try {
    await saveConfig(key, parsers[key](value));
    return { ok: true };
  } catch (error) {
    if (error instanceof ConfigError) return { ok: false, error: error.message };
    console.error("No se pudo guardar la configuración", error);
    return { ok: false, error: "No se pudo guardar. Probá de nuevo." };
  }
}

function parseDevice(input: unknown): PushDevice | null {
  const { endpoint, p256dh, auth } = (input ?? {}) as Record<string, unknown>;
  if (typeof endpoint !== "string" || typeof p256dh !== "string" || typeof auth !== "string") return null;
  if (endpoint.length > 2000 || p256dh.length > 200 || auth.length > 100) return null;
  return URL.canParse(endpoint) && new URL(endpoint).protocol === "https:" ? { endpoint, p256dh, auth } : null;
}

export async function enablePush(input: unknown): Promise<SaveResult> {
  if (!isAdmin()) return EXPIRED;
  const device = parseDevice(input);
  if (!device) return { ok: false, error: "Este navegador no devolvió datos válidos." };
  await saveDevice(device);
  return { ok: true };
}

export async function disablePush(endpoint: string): Promise<SaveResult> {
  if (!isAdmin()) return EXPIRED;
  await removeDevice(String(endpoint));
  return { ok: true };
}

export async function testPush(endpoint: string): Promise<SaveResult> {
  if (!isAdmin()) return EXPIRED;
  const sent = await notify(
    { title: "Los avisos funcionan", body: "Así te va a llegar cada presupuesto nuevo.", url: "", tag: "prueba" },
    String(endpoint),
  );
  return sent ? { ok: true } : { ok: false, error: "No se pudo enviar. Desactivá los avisos y volvé a activarlos." };
}

const isStatus = (v: unknown): v is QuoteStatus => STATUSES.some((s) => s.id === v);
const isId = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0 && (v as number) < 2 ** 31;
const isAmount = (v: unknown): v is number | null =>
  v === null || (Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 2_000_000_000);

export async function changeStatus(id: number, status: string): Promise<SaveResult> {
  if (!isAdmin()) return EXPIRED;
  if (!isId(id) || !isStatus(status)) return { ok: false, error: "Datos inválidos." };
  await setQuoteStatus(id, status);
  revalidatePath("/admin", "layout");
  return { ok: true };
}

export async function saveSale(
  id: number,
  sale: { status: string; finalPrice: number | null; deposit: number | null; notes: string },
): Promise<SaveResult> {
  if (!isAdmin()) return EXPIRED;
  if (!isId(id) || !isStatus(sale?.status) || typeof sale.notes !== "string") return { ok: false, error: "Datos inválidos." };
  if (!isAmount(sale.finalPrice) || !isAmount(sale.deposit)) return { ok: false, error: "Revisá los montos." };
  if (sale.notes.length > 5000) return { ok: false, error: "Las notas son demasiado largas." };
  await updateQuote(id, { status: sale.status, finalPrice: sale.finalPrice, deposit: sale.deposit, notes: sale.notes.trim() });
  revalidatePath("/admin", "layout");
  return { ok: true };
}
