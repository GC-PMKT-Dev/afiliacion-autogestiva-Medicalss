// Dos builds del mismo código (ver docker-compose.yml):
// - autogestiva-frontend: 360.cober.online/afiliaciones-venta-autogestiva (staff + autogestión).
// - autogestiva-publico:  medicals.cober.online, sin prefijo (NEXT_PUBLIC_BASE_PATH vacío).
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? '/afiliaciones-venta-autogestiva'

/** @type {import('next').NextConfig} */
const nextConfig = {
  agentRules: false,
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  // Se sirve detrás de nginx bajo este subpath en 360.cober.online.
  basePath,
  output: 'standalone',

  // /autogestion es la landing Next de Cober (app/autogestion/page.tsx). Se quitó
  // el rewrite que la tapaba con la landing estática de Medical's (public/lp/).
  // En el dominio público (sin prefijo) la raíz también muestra esa landing, en
  // vez de redirigir al login de staff (app/page.tsx).
  async rewrites() {
    return {
      beforeFiles: basePath === '' ? [{ source: '/', destination: '/autogestion' }] : [],
    }
  },
}

export default nextConfig
