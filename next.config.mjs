const SITE = "https://recrebr.com.ar";
const DASHBOARD_HOST = "dashboard.recrebr.com.ar";
const onDashboard = [{ type: "host", value: DASHBOARD_HOST }];

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Permite que el service worker, que está en /panel/, controle /admin.
  async headers() {
    return [
      {
        source: "/panel/sw.js",
        headers: [
          { key: "Service-Worker-Allowed", value: "/admin" },
          { key: "Cache-Control", value: "no-cache" },
        ],
      },
    ];
  },
  // El panel vive en su propio subdominio y el sitio público en el principal. En
  // local y en los previews no hay subdominio: ahí se entra por /admin.
  // Temporales (307) para que los navegadores no los guarden.
  async redirects() {
    return [
      { source: "/", has: onDashboard, destination: "/admin", permanent: false },
      { source: "/calculadora", has: onDashboard, destination: `${SITE}/calculadora`, permanent: false },
      {
        source: "/admin/:path*",
        has: [{ type: "host", value: "(?:www\\.)?recrebr\\.com\\.ar" }],
        destination: `https://${DASHBOARD_HOST}/admin/:path*`,
        permanent: false,
      },
    ];
  },
  experimental: {
    // Estas páginas se regeneran cuando se guarda algo en /admin y leen estos archivos
    // con fs: tienen que viajar con la función del servidor.
    outputFileTracingIncludes: {
      "/": ["./public/legacy/**/*"],
      "/calculadora": ["./public/legacy/critical.css"],
      "/calculadora/isla": ["./public/legacy/critical.css"],
    },
  },
};

export default nextConfig;
