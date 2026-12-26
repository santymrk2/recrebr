import "server-only";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";

export const MAX_PHOTO_BYTES = 3_000_000;

// Se mira el contenido, no el tipo que declara el navegador.
function detectType(bytes: Buffer) {
  if (bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "image/jpeg";
  if (bytes.toString("latin1", 0, 4) === "RIFF" && bytes.toString("latin1", 8, 12) === "WEBP") return "image/webp";
  return null;
}

/** Devuelve la ruta pública, o null si no es una imagen válida. */
export async function savePhoto(bytes: Buffer) {
  const type = detectType(bytes);
  if (!type || bytes.length > MAX_PHOTO_BYTES) return null;
  const id = randomUUID();
  const sql = await db();
  await sql`insert into photos (id, type, bytes) values (${id}, ${type}, ${bytes})`;
  return `/fotos/${id}`;
}

export async function readPhoto(id: string) {
  const sql = await db();
  const [row] = await sql<{ type: string; bytes: Buffer }[]>`select type, bytes from photos where id = ${id}`;
  return row ?? null;
}
