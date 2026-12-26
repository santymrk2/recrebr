"use client";

import { createContext, useContext } from "react";
import { joinAdmin } from "@/lib/adminPath";

const Base = createContext("/admin");

export function AdminBase({ base, children }: { base: string; children: React.ReactNode }) {
  return <Base.Provider value={base}>{children}</Base.Provider>;
}

/** Lo mismo que adminPath(), para componentes de cliente. */
export function useAdminPath() {
  const base = useContext(Base);
  return (path?: string) => joinAdmin(base, path);
}
