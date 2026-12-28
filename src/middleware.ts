import { NextResponse, type NextRequest } from "next/server";
import { DASHBOARD_HOST } from "@/lib/adminPath";

// El panel vive en src/app/admin, pero en producción solo se ve en su subdominio
// y sin /admin en la dirección. En local y en los previews no hay subdominio: ahí
// se entra por /admin.
const PANEL = /^\/(?:(?:login|presupuestos|juegos|resenas|precios|traslado)(?:\/.*)?|fotos|app\.webmanifest)?$/;

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const host = request.headers.get("host")?.split(":")[0] ?? "";
  const inAdmin = pathname === "/admin" || pathname.startsWith("/admin/");
  const url = request.nextUrl.clone();

  if (host !== DASHBOARD_HOST) {
    const isPublicSite = process.env.VERCEL_ENV === "production" || /^(www\.)?recrebr\.com\.ar$/.test(host);
    if (!inAdmin || !isPublicSite) return NextResponse.next();
    url.pathname = "/no-existe"; // responde el 404 del sitio
    return NextResponse.rewrite(url);
  }
  if (inAdmin) {
    url.host = request.headers.get("host")!;
    url.pathname = pathname.slice("/admin".length) || "/";
    return NextResponse.redirect(url);
  }
  if (pathname === "/calculadora") return NextResponse.redirect("https://www.recrebr.com.ar/calculadora");
  if (!PANEL.test(pathname)) return NextResponse.next();
  url.pathname = `/admin${pathname === "/" ? "" : pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: [
    "/admin/:path*",
    // El resto del sitio público no pasa por acá.
    { source: "/((?!_next/|api/|panel/).*)", has: [{ type: "host", value: "dashboard.recrebr.com.ar" }] },
  ],
};
