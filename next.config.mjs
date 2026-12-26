/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // La home se regenera cuando se guarda algo en /admin y lee estos archivos
    // con fs: tienen que viajar con la función del servidor.
    outputFileTracingIncludes: { "/": ["./public/legacy/**/*"] },
  },
};

export default nextConfig;
