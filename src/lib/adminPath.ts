export const DASHBOARD_HOST = "dashboard.recrebr.com.ar";

/**
 * Prefijo de las direcciones del panel: ninguno en su subdominio, /admin en
 * local y en los previews (ver src/middleware.ts).
 */
export const adminBase = (host: string | null) => (host?.split(":")[0] === DASHBOARD_HOST ? "" : "/admin");

/** `path` empieza con "/"; vacío es el inicio del panel. */
export const joinAdmin = (base: string, path = "") => base + path || "/";
