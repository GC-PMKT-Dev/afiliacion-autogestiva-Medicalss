import localFont from 'next/font/local'

// Poppins auto-hospedada (subset latin), tomada originalmente del sitio de Medical's
// (public/lp/assets/css/medicals.css). Se usa SOLO en el funnel de
// autogestión: evita el round-trip a fonts.googleapis.com y mantiene la
// identidad de marca sin tocar la tipografía Inter de las pantallas de staff.
export const poppins = localFont({
  src: [
    { path: '../fonts/poppins-400.woff2', weight: '400', style: 'normal' },
    { path: '../fonts/poppins-500.woff2', weight: '500', style: 'normal' },
    { path: '../fonts/poppins-600.woff2', weight: '600', style: 'normal' },
    { path: '../fonts/poppins-700.woff2', weight: '700', style: 'normal' },
    { path: '../fonts/poppins-800.woff2', weight: '800', style: 'normal' },
  ],
  variable: '--font-poppins-local',
  display: 'swap',
  fallback: ['system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
})
