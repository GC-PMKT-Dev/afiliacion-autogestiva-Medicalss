// Validación de formato en el cliente para el form de inicio de autogestión
// (/autogestion/iniciar). Espeja las reglas del backend para que el usuario vea
// el error sin hacer round-trip:
//   - DNI ......... backend/models/clientes/clienteModel.js  → validarDni
//   - Teléfono .... backend/models/formLead/formModel.js     → validarDatosLead + normalizarNumeroWhatsApp
// El backend revalida igual: esto es UX, no seguridad. Si cambian las reglas
// allá, actualizar acá.

/** Deja solo dígitos y recorta a 8 (largo máximo de un DNI argentino). */
export function sanitizarDni(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 8)
}

/** Charset que acepta el backend para el teléfono ([\d\s()+-]), recortado a 20. */
export function sanitizarTelefono(raw: string): string {
  return raw.replace(/[^\d\s()+-]/g, '').slice(0, 20)
}

/** Sin espacios y recortado a 150 (largo de la columna clientes.correo). */
export function sanitizarEmail(raw: string): string {
  return raw.replace(/\s/g, '').slice(0, 150)
}

/** @returns mensaje de error o null si es válido. Backend: /^\d{7,8}$/ */
export function validarDni(dni: string): string | null {
  const v = dni.trim()
  if (!v) return 'Ingresá tu DNI.'
  if (!/^\d{7,8}$/.test(v)) return 'El DNI debe tener 7 u 8 dígitos, sin puntos.'
  return null
}

/**
 * @returns mensaje de error o null. El email es OPCIONAL en /iniciar: '' es
 * válido. Regex pragmática (no RFC completo); el backend revalida con
 * validator.isEmail (FormLead.validarDatosLead).
 */
export function validarEmail(raw: string): string | null {
  const v = raw.trim()
  if (!v) return null
  if (v.length > 150 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
    return 'Revisá el email: debe tener el formato nombre@dominio.com.'
  }
  return null
}

/**
 * Puerto EXACTO de normalizarNumeroWhatsApp (backend/models/formLead/formModel.js).
 * Mantener en sync. Devuelve el número en formato +54… o el original si es
 * demasiado corto para normalizar (mismo comportamiento que el backend).
 */
function normalizarTelefonoAR(numero: string): string {
  if (!numero) return ''
  let limpio = numero.replace(/[\s()\-+]/g, '')
  if (limpio.length < 10) return numero

  if (limpio.startsWith('0')) {
    limpio = '54' + limpio.substring(1)
  } else if (limpio.startsWith('54')) {
    // ya trae código de país
  } else if (limpio.length === 11 && limpio.startsWith('11')) {
    limpio = '54' + limpio
  } else if (limpio.length === 10) {
    limpio = '54' + limpio
  } else if (limpio.length === 9) {
    limpio = '541' + limpio
  }
  return '+' + limpio
}

const TELEFONO_SECUENCIAL = ['0123456789', '1234567890', '9876543210', '0987654321']

/** @returns mensaje de error o null si es válido. */
export function validarTelefono(raw: string): string | null {
  const v = raw.trim()
  if (!v) return 'Ingresá tu número de WhatsApp.'
  if (!/^[\d\s()+-]{8,20}$/.test(v)) {
    return 'El teléfono debe tener entre 8 y 20 caracteres (números, espacios y + - ( )).'
  }

  const norm = normalizarTelefonoAR(v)
  const soloDigitos = norm.replace(/\D/g, '')
  const nacional = soloDigitos.slice(-10)
  const digitosUnicos = new Set(nacional).size

  if (
    !norm.startsWith('+54') ||
    soloDigitos.length < 12 ||
    soloDigitos.length > 13 ||
    digitosUnicos < 3 ||
    TELEFONO_SECUENCIAL.includes(nacional)
  ) {
    return 'No parece un número de Argentina válido. Revisá el código de área y que esté completo.'
  }
  return null
}

/**
 * Formatea el teléfono para confirmárselo al usuario ANTES de gastar el WhatsApp
 * del OTP (/autogestion/iniciar → paso de confirmación). Normaliza igual que el
 * backend y agrupa como "+54 [9] <área> <abonado>" — ej. "+54 11 1234 5678".
 * Si el input no se puede normalizar a +54, devuelve el texto tal cual (mismo
 * criterio conservador que normalizarTelefonoAR).
 */
export function formatearTelefonoAR(raw: string): string {
  const norm = normalizarTelefonoAR(raw)
  if (!norm.startsWith('+54')) return raw.trim()

  let resto = norm.slice(3) // dígitos después de "+54"
  let movil = ''
  if (resto.length > 10 && resto.startsWith('9')) {
    movil = '9 '
    resto = resto.slice(1)
  }

  // Los últimos 8 dígitos son el abonado; lo que sobra adelante es el área.
  const abonado = resto.length > 8 ? resto.slice(-8) : resto
  const area = resto.length > 8 ? resto.slice(0, -8) : ''
  const abonadoFmt =
    abonado.length === 8 ? `${abonado.slice(0, 4)} ${abonado.slice(4)}` : abonado

  return `+54 ${movil}${area ? `${area} ` : ''}${abonadoFmt}`.replace(/ +/g, ' ').trim()
}
