import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { MAX_PHOTO_BYTES, savePhoto } from "@/lib/photos";

export async function POST(request: Request) {
  if (!isAdmin()) return NextResponse.json({ error: "Volvé a entrar al panel." }, { status: 401 });
  if (Number(request.headers.get("content-length")) > MAX_PHOTO_BYTES) {
    return NextResponse.json({ error: "La foto es demasiado pesada." }, { status: 413 });
  }
  const src = await savePhoto(Buffer.from(await request.arrayBuffer()));
  if (!src) return NextResponse.json({ error: "Ese archivo no es una foto válida." }, { status: 400 });
  return NextResponse.json({ src }, { status: 201 });
}
