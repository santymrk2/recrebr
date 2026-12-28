/** @type {import('next').NextConfig} */
const nextConfig = {
  // Permite que el service worker, que está en /panel/, controle todo el panel.
  async headers() {
    return [
      {
        // Que otro sitio no pueda mostrar el nuestro (ni el panel) dentro de un marco.
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
      {
        source: "/panel/sw.js",
        headers: [
          { key: "Service-Worker-Allowed", value: "/" },
          { key: "Cache-Control", value: "no-cache" },
        ],
      },
    ];
  },
  experimental: {
    // Estas páginas se regeneran cuando se guarda algo en /admin y leen estos archivos
    // con fs: tienen que viajar con la función del servidor.
    outputFileTracingIncludes: {
      "/_not-found": ["./public/legacy/critical.css"],
      "/": ["./public/legacy/**/*"],
      "/calculadora": ["./public/legacy/critical.css"],
      "/juegos/[juego]": ["./public/legacy/critical.css"],
      "/jugar/[juego]": ["./public/legacy/critical.css"],
      "/calculadora/isla": ["./public/legacy/critical.css"],
    },
  },
};

export default nextConfig;
