/** @type {import('next').NextConfig} */
const nextConfig = {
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
