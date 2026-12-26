"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { SaveResult } from "../actions";

/** Estado común de los formularios: cambios sin guardar, guardando, error. */
export function useSave() {
  const router = useRouter();
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const touch = useCallback(() => { setDirty(true); setMessage(null); }, []);

  const run = async (save: () => Promise<SaveResult>) => {
    setSaving(true);
    setMessage(null);
    try {
      const result = await save();
      if (result.ok) {
        setDirty(false);
        setMessage({ ok: true, text: "Guardado" });
        router.refresh();
      } else setMessage({ ok: false, text: result.error });
    } catch {
      setMessage({ ok: false, text: "No se pudo guardar. Revisá la conexión y probá de nuevo." });
    }
    setSaving(false);
  };
  return { dirty, saving, message, touch, run };
}
