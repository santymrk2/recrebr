/** @type {import('next').NextConfig} */
const nextConfig = {
  // Permite que el service worker, que está en /panel/, controle todo el panel.
  async headers() {
    return [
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
      "/": ["./public/legacy/**/*"],
      "/calculadora": ["./public/legacy/critical.css"],
      "/jugar/[juego]": ["./public/legacy/critical.css"],
      "/calculadora/isla": ["./public/legacy/critical.css"],
    },
  },
};

export default nextConfig;
