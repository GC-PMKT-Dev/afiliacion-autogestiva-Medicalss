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

  // PREVISUALIZACIÓN: el landing estático nuevo (public/lp/; docs en
  // docs/landing-medicals/) se muestra en /autogestion, tapando la landing
  // Next actual (app/autogestion/page.tsx, que queda intacta). `beforeFiles`
  // para ganarle a la ruta de filesystem. Los sub-paths (/autogestion/iniciar,
  // /verificar, /cotizador, /poliza, /estado, /acceso) NO se tocan.
  // Para volver atrás: borrar este bloque `rewrites`.
  async rewrites() {
    return {
      beforeFiles: [
        // En el dominio público (sin prefijo) la raíz también es la landing.
        ...(basePath === '' ? [{ source: '/', destination: '/lp/afiliacion-online/index.html' }] : []),
        { source: '/autogestion', destination: '/lp/afiliacion-online/index.html' },
        { source: '/autogestion/', destination: '/lp/afiliacion-online/index.html' },
        { source: '/autogestion/whatsapp', destination: '/lp/afiliacion-whatsapp/index.html' },
      ],
    }
  },
}

export default nextConfig
