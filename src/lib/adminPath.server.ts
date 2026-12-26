import "server-only";
import { headers } from "next/headers";
import { adminBase, joinAdmin } from "@/lib/adminPath";

/** Dirección de una pantalla del panel según desde dónde se entró. */
export const adminPath = (path?: string) => joinAdmin(adminBase(headers().get("host")), path);
