"use client";

import { useRef, useState } from "react";
import type { Photo } from "@/lib/config/types";
import { useAdminPath } from "../../AdminBase";
import { Grip, SortableItem, SortableList } from "../Sortable";

const MAX_SIDE = 1600;
const MAX_PHOTOS = 13; // la portada + 12

// Se achica en el navegador: la foto de una cámara pesa ~10 MB.
async function shrink(file: File): Promise<Blob> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff"; // un PNG transparente no queda negro en JPEG
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  const encode = (type: string) => new Promise<Blob | null>((done) => canvas.toBlob(done, type, 0.82));
  // Safari no codifica WebP y devuelve PNG: en ese caso, JPEG.
  let blob = await encode("image/webp");
  if (blob?.type !== "image/webp") blob = await encode("image/jpeg");
  if (!blob) throw new Error("No se pudo procesar");
  return blob;
}

export function PhotosField({ gameName, photos, onChange }: {
  gameName: string; photos: Photo[]; onChange: (photos: Photo[]) => void;
}) {
  const adminPath = useAdminPath();
  const input = useRef<HTMLInputElement>(null);
  // Mientras suben varias fotos, la lista puede cambiar: se lee siempre la última.
  const latest = useRef(photos);
  latest.current = photos;
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const apply = (next: Photo[]) => { latest.current = next; onChange(next); };

  async function upload(files: File[]) {
    setUploading(true);
    setError("");
    for (const file of files) {
      if (latest.current.length >= MAX_PHOTOS) { setError(`Máximo ${MAX_PHOTOS} fotos por juego.`); break; }
      try {
        const body = await shrink(file).catch(() => { throw new Error("no se pudo leer. Probá con JPG o PNG."); });
        const response = await fetch(adminPath("/fotos"), { method: "POST", body });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error ?? "no se pudo subir.");
        apply([...latest.current, { src: result.src, alt: gameName }]);
      } catch (e) {
        setError(`${file.name}: ${(e as Error).message}`);
      }
    }
    setUploading(false);
  }

  return (
    <div className="adm-stack">
      <SortableList className="adm-photos" grid holdToDrag items={photos} getId={(p) => p.src} onChange={apply}>
        {photos.map((photo, i) => (
          <SortableItem key={photo.src} id={photo.src}>{(handle) => (<>
            <button {...handle} className="adm-photo" aria-label={`Mover foto ${i + 1}${photo.alt ? `: ${photo.alt}` : ""}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.src} alt="" loading="lazy" draggable={false} />
              <Grip />
            </button>
            <input
              aria-label="Qué se ve en la foto" placeholder="Qué se ve en la foto" maxLength={200} value={photo.alt}
              onChange={(e) => apply(photos.map((p, k) => (k === i ? { ...p, alt: e.target.value } : p)))}
            />
            <span>
              {i === 0 ? <b>Portada</b> : (
                <button type="button" className="adm-link" onClick={() => apply([photo, ...photos.filter((_, k) => k !== i)])}>Usar de portada</button>
              )}
              <button type="button" className="adm-link adm-danger" onClick={() => apply(photos.filter((_, k) => k !== i))}>Quitar</button>
            </span>
          </>)}</SortableItem>
        ))}
      </SortableList>
      <input
        ref={input} type="file" accept="image/*" multiple hidden
        onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ""; if (files.length) upload(files); }}
      />
      {error && <p className="adm-error" role="alert">{error}</p>}
      <div><button type="button" className="adm-btn adm-btn-alt" disabled={uploading} onClick={() => input.current?.click()}>
        {uploading ? "Subiendo…" : "Subir fotos"}
      </button></div>
    </div>
  );
}
