import "server-only";
import { createHmac, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { adminPath } from "@/lib/adminPath.server";

// Un solo usuario (el dueño) con contraseña en ADMIN_PASSWORD. La sesión es una
// cookie firmada con una clave derivada de esa contraseña: cambiarla cierra
// todas las sesiones abiertas.
const COOKIE = "br_admin";
const SESSION_DAYS = 30;
export const MIN_PASSWORD_LENGTH = 10;

export function hasAdminPassword() {
  return (process.env.ADMIN_PASSWORD ?? "").length >= MIN_PASSWORD_LENGTH;
}

let cached: { password: string; key: Buffer } | undefined;
function signingKey() {
  const password = process.env.ADMIN_PASSWORD ?? "";
  if (cached?.password !== password) {
    cached = { password, key: scryptSync(password, "br-admin-session", 32) };
  }
  return cached.key;
}

function sign(value: string) {
  return createHmac("sha256", signingKey()).update(value).digest();
}

export function checkPassword(candidate: string) {
  if (!hasAdminPassword()) return false;
  // Se comparan los HMAC para que el largo no se filtre por tiempo.
  return timingSafeEqual(sign(candidate), sign(process.env.ADMIN_PASSWORD!));
}

export function startSession() {
  const maxAge = SESSION_DAYS * 24 * 60 * 60;
  const expires = String(Date.now() + maxAge * 1000);
  cookies().set(COOKIE, `${expires}.${sign(`session:${expires}`).toString("hex")}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: adminPath(),
    maxAge,
  });
}

export function endSession() {
  cookies().set(COOKIE, "", { path: adminPath(), maxAge: 0 });
}

export function isAdmin() {
  if (!hasAdminPassword()) return false;
  const [expires, signature] = (cookies().get(COOKIE)?.value ?? "").split(".");
  if (!expires || !signature || !(Number(expires) > Date.now())) return false;
  const given = Buffer.from(signature, "hex");
  const expected = sign(`session:${expires}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Cambia cuando cambia la contraseña. */
export function sessionFingerprint() {
  return sign("fingerprint").toString("hex");
}

/** Va al principio de cada página y cada acción de /admin (un layout no alcanza). */
export function requireAdmin() {
  if (!isAdmin()) redirect(adminPath("/login"));
}
