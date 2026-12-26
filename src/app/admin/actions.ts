"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { checkPassword, endSession, requireAdmin, startSession } from "@/lib/auth";
import { ConfigError, parsers } from "@/lib/config/validate";
import { saveConfig } from "@/lib/config/store";
import type { SiteConfig } from "@/lib/config/types";
import { hasDatabase } from "@/lib/db";
import { allowAttempt, clearAttempts, clientKey } from "@/lib/rateLimit";
import { setQuoteStatus, updateQuote } from "@/lib/quotes/store";
import { STATUSES, type QuoteStatus } from "@/lib/quotes/types";

export type SaveResult = { ok: true } | { ok: false; error: string };

export async function login(_prev: { error: string }, form: FormData) {
  if (!hasDatabase()) return { error: "Falta conectar la base de datos." };
  const key = clientKey("login");
  if (!(await allowAttempt(key, 10, 15))) {
    return { error: "Demasiados intentos. Esperá 15 minutos." };
  }
  if (!checkPassword(String(form.get("password") ?? ""))) return { error: "La contraseña no es correcta." };
  await clearAttempts(key);
  startSession();
  redirect("/admin");
}

export async function logout() {
  endSession();
  redirect("/admin/login");
}

export async function saveSection(key: keyof SiteConfig, value: unknown): Promise<SaveResult> {
  requireAdmin();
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

const isStatus = (v: unknown): v is QuoteStatus => STATUSES.some((s) => s.id === v);
const isId = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0 && (v as number) < 2 ** 31;
const isAmount = (v: unknown): v is number | null =>
  v === null || (Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 2_000_000_000);

export async function changeStatus(id: number, status: string): Promise<SaveResult> {
  requireAdmin();
  if (!isId(id) || !isStatus(status)) return { ok: false, error: "Datos inválidos." };
  await setQuoteStatus(id, status);
  revalidatePath("/admin", "layout");
  return { ok: true };
}

export async function saveSale(
  id: number,
  sale: { status: string; finalPrice: number | null; deposit: number | null; notes: string },
): Promise<SaveResult> {
  requireAdmin();
  if (!isId(id) || !isStatus(sale?.status) || typeof sale.notes !== "string") return { ok: false, error: "Datos inválidos." };
  if (!isAmount(sale.finalPrice) || !isAmount(sale.deposit)) return { ok: false, error: "Revisá los montos." };
  if (sale.notes.length > 5000) return { ok: false, error: "Las notas son demasiado largas." };
  await updateQuote(id, { status: sale.status, finalPrice: sale.finalPrice, deposit: sale.deposit, notes: sale.notes.trim() });
  revalidatePath("/admin", "layout");
  return { ok: true };
}
