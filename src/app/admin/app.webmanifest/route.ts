// Manifest del panel (el sitio público no se instala).
export const dynamic = "force-static";

export function GET() {
  return Response.json(
    {
      id: "/admin",
      name: "B&R Panel",
      short_name: "B&R Panel",
      description: "Presupuestos, juegos y precios de B&R",
      lang: "es-AR",
      start_url: "/admin",
      scope: "/admin",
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
