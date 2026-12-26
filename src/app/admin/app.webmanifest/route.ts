import { adminPath } from "@/lib/adminPath.server";

// Manifest del panel (el sitio público no se instala).
export function GET() {
  const start = adminPath();
  return Response.json(
    {
      id: start,
      name: "B&R Panel",
      short_name: "B&R Panel",
      description: "Presupuestos, juegos y precios de B&R",
      lang: "es-AR",
      start_url: start,
      scope: start,
      display: "standalone",
      background_color: "#fdf8f2",
      theme_color: "#fdf8f2",
      icons: [
        { src: "/panel/icon-192.png", sizes: "192x192", type: "image/png" },
        { src: "/panel/icon-512.png", sizes: "512x512", type: "image/png" },
        { src: "/panel/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      ],
    },
    { headers: { "Content-Type": "application/manifest+json" } },
  );
}
