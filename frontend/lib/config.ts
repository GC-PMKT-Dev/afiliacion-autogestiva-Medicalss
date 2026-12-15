export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4007/api'

export const WS_URL =
  process.env.NEXT_PUBLIC_WS_URL ?? 'http://localhost:4007'

export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? ''

// Prefija una ruta de /public con el basePath. Necesario para <Image> de
// next/image cuando images.unoptimized está activo: en ese modo Next NO agrega
// el basePath al src (a diferencia de <Link> y de los assets de _next).
export const publicAsset = (path: string) => `${BASE_PATH}${path}`

export const RECAPTCHA_SITE_KEY = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY ?? ''

// Google Maps JavaScript API (Places). Habilitar "Maps JavaScript API" +
// "Places API" en Google Cloud y restringir la key por referrer del dominio.
// Si falta o el script no carga, el selector de localidad degrada al <select>
// del catálogo de /clientes/localidades (ver LocalidadSelect).
export const GOOGLE_MAPS_API_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? ''

// WhatsApp de atención de Medical's (el mismo que usa la landing estática de public/lp).
export const WHATSAPP_AYUDA_URL =
  'https://wa.me/5491133509461?text=' +
  encodeURIComponent("Hola, necesito ayuda con mi afiliación online a Medical's.")

export const ENDPOINTS = {
  AUTH: `${API_URL}/auth`,
  SESSIONS: `${API_URL}/sessions`,
  ADMIN: `${API_URL}/admin`,
  BACKOFFICE: `${API_URL}/backoffice`,
  PROSPECTOS: `${API_URL}/prospectos`,
  TIPOS_AFILIACION: `${API_URL}/tipos_afiliacion`,
  LEAD: `${API_URL}/lead`,
  CLIENTES: `${API_URL}/clientes`,
  BASE_URL: WS_URL,
}

export const ROLES = {
  VENDEDOR: 1,
  SUPERVISOR: 2,
  ADMIN: 3,
  BACK_OFFICE: 4,
  ADMINISTRATIVO: 5,
} as const

export type Role = (typeof ROLES)[keyof typeof ROLES]

// Home de cada rol con acceso al panel. Es también la lista de roles
// habilitados: sólo Admin y Back Office. El resto (vendedor, supervisor,
// administrativo) no puede ingresar — el front viejo (frontv1) ya no existe.
// Rutas relativas a la app (sin basePath: next/navigation lo agrega solo).
export const ROLE_HOME: Record<number, string> = {
  [ROLES.ADMIN]: '/admin',
  [ROLES.BACK_OFFICE]: '/backoffice',
}

export const tieneAccesoAlPanel = (role: number) => role in ROLE_HOME

export const MENSAJE_SIN_ACCESO =
  'Tu usuario no tiene acceso a este sistema. Solo pueden ingresar usuarios de Administración y Back Office.'
