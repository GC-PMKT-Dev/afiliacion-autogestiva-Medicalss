// Storage SEPARADO del de staff (lib/auth-storage.ts). La SESIÓN (token + datos)
// vive en sessionStorage: es una sesión de invitado corta (24h) y no tiene sentido
// que sobreviva entre pestañas/reinicios — reduce la exposición en un dispositivo
// compartido.
// EXCEPCIÓN: la "verificación pendiente" (pre-OTP: sólo un clienteId + teléfono,
// sin token) va en localStorage con TTL corto, para poder retomar el OTP tras
// cerrar la pestaña o en otra pestaña del mismo dispositivo. El OTP igual expira
// server-side a los 10 min.
export interface ClienteSesion {
  id: string
  nombre: string
  apellido: string
  tieneProspecto: boolean
}

const KEYS = {
  token: 'cliente_token',
  id: 'cliente_id',
  nombre: 'cliente_nombre',
  apellido: 'cliente_apellido',
  tieneProspecto: 'cliente_tiene_prospecto',
  // Borrador del form de /iniciar. Se guarda al pedir el código para que, si el
  // usuario vuelve desde /verificar a corregir un número mal tipeado, no tenga
  // que recargar nombre/apellido/DNI/localidad. Se descarta al abrir sesión.
  borradorIniciar: 'cliente_borrador_iniciar',
} as const

// Verificación pendiente (localStorage, no sessionStorage — ver comentario arriba).
const PENDIENTE_KEY = 'cliente_verificacion_pendiente'
const PENDIENTE_TTL_MS = 15 * 60 * 1000

export interface VerificacionPendiente {
  clienteId: string
  /** null cuando se llegó por deep link (?c=): no se conoce el teléfono. */
  telefono: string | null
  /** Ruta interna a la que ir tras el OTP (hand-off del Cober Flow). */
  next: string | null
  /** Canal por el que se mandó el OTP: 'whatsapp' (default) o 'email'. */
  canal: 'whatsapp' | 'email'
}

export function getClienteToken(): string | null {
  if (typeof window === 'undefined') return null
  return sessionStorage.getItem(KEYS.token)
}

export function getClienteSesion(): ClienteSesion | null {
  if (typeof window === 'undefined') return null
  const token = sessionStorage.getItem(KEYS.token)
  const id = sessionStorage.getItem(KEYS.id)
  if (!token || !id) return null
  return {
    id,
    nombre: sessionStorage.getItem(KEYS.nombre) ?? '',
    apellido: sessionStorage.getItem(KEYS.apellido) ?? '',
    tieneProspecto: sessionStorage.getItem(KEYS.tieneProspecto) === '1',
  }
}

export function setClienteSesion(sesion: ClienteSesion, token: string) {
  sessionStorage.setItem(KEYS.token, token)
  sessionStorage.setItem(KEYS.id, sesion.id)
  sessionStorage.setItem(KEYS.nombre, sesion.nombre)
  sessionStorage.setItem(KEYS.apellido, sesion.apellido)
  sessionStorage.setItem(KEYS.tieneProspecto, sesion.tieneProspecto ? '1' : '0')
  sessionStorage.removeItem(KEYS.borradorIniciar)
  clearVerificacionPendiente()
}

/**
 * Pestaña abierta con window.open desde el funnel (p.ej. los términos y
 * condiciones): si el navegador no le copió el sessionStorage, toma la sesión
 * de la pestaña que la abrió (mismo origen). Best-effort.
 */
export function heredarSesionDeOpener() {
  if (typeof window === 'undefined') return
  try {
    if (sessionStorage.getItem(KEYS.token)) return
    const origen = (window.opener as Window | null)?.sessionStorage
    if (!origen?.getItem(KEYS.token)) return
    for (const key of [KEYS.token, KEYS.id, KEYS.nombre, KEYS.apellido, KEYS.tieneProspecto]) {
      const valor = origen.getItem(key)
      if (valor !== null) sessionStorage.setItem(key, valor)
    }
  } catch {
    /* opener de otro origen o storage bloqueado: RequireCliente pedirá iniciar sesión */
  }
}

export function clearClienteSesion() {
  if (typeof window === 'undefined') return
  Object.values(KEYS).forEach((key) => sessionStorage.removeItem(key))
  clearVerificacionPendiente()
}

export function setVerificacionPendiente(
  clienteId: string,
  telefono: string | null,
  next?: string | null,
  canal: 'whatsapp' | 'email' = 'whatsapp',
) {
  if (typeof window === 'undefined') return
  // Sólo se aceptan rutas internas (evita open-redirect vía ?next=).
  const nextLimpio = next && next.startsWith('/') && !next.startsWith('//') ? next : null
  try {
    localStorage.setItem(
      PENDIENTE_KEY,
      JSON.stringify({ clienteId, telefono: telefono ?? null, next: nextLimpio, canal, ts: Date.now() }),
    )
  } catch {
    /* storage bloqueado: se reintentará el flujo desde /iniciar o vía ?c= */
  }
}

export function getVerificacionPendiente(): VerificacionPendiente | null {
  if (typeof window === 'undefined') return null
  let raw: string | null = null
  try {
    raw = localStorage.getItem(PENDIENTE_KEY)
  } catch {
    return null
  }
  if (!raw) return null
  try {
    const p = JSON.parse(raw)
    if (!p?.clienteId || typeof p.ts !== 'number' || Date.now() - p.ts > PENDIENTE_TTL_MS) {
      clearVerificacionPendiente()
      return null
    }
    return {
      clienteId: String(p.clienteId),
      telefono: p.telefono ?? null,
      next: p.next ?? null,
      canal: p.canal === 'email' ? 'email' : 'whatsapp',
    }
  } catch {
    return null
  }
}

export function clearVerificacionPendiente() {
  if (typeof window === 'undefined') return
  try {
    localStorage.removeItem(PENDIENTE_KEY)
  } catch {
    /* noop */
  }
}

// 🧪 Sólo testing: el backend con OTP_TESTING_BYPASS no manda el código y lo
// devuelve (codigo_testing); /verificar lo completa solo. En prod nunca viene.
const OTP_TESTING_KEY = 'cliente_otp_testing'

export function setCodigoTesting(codigo: unknown) {
  try {
    if (typeof codigo === 'string' && /^\d{6}$/.test(codigo)) sessionStorage.setItem(OTP_TESTING_KEY, codigo)
    else sessionStorage.removeItem(OTP_TESTING_KEY)
  } catch {
    /* noop */
  }
}

export function getCodigoTesting(): string | null {
  try {
    return sessionStorage.getItem(OTP_TESTING_KEY)
  } catch {
    return null
  }
}

/** Guarda el borrador del form de /iniciar (best-effort: si el storage falla, se ignora). */
export function setBorradorIniciar(borrador: Record<string, unknown>) {
  try {
    sessionStorage.setItem(KEYS.borradorIniciar, JSON.stringify(borrador))
  } catch {
    /* storage lleno o bloqueado: el borrador es una comodidad, no algo crítico */
  }
}

/** Devuelve el borrador guardado del form de /iniciar, o null si no hay / está corrupto. */
export function getBorradorIniciar(): Record<string, string> | null {
  if (typeof window === 'undefined') return null
  const raw = sessionStorage.getItem(KEYS.borradorIniciar)
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : null
  } catch {
    return null
  }
}
