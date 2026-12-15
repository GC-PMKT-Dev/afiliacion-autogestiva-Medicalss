import { TableCell } from '@/components/ui/table'

// Textos y formatos compartidos por las pestañas «Mapa de calor» y «Mapa visual».

export const PANTALLAS: Record<string, string> = {
  landing: 'Landing',
  iniciar: 'Inicio (datos y teléfono)',
  verificar: 'Código de verificación',
  continuar: 'Retomar solicitud',
  cotizador: 'Cotizador',
  'poliza:datos': 'Solicitud · Datos',
  'poliza:integrantes': 'Solicitud · Integrantes',
  'poliza:salud': 'Solicitud · Salud',
  'poliza:resumen': 'Solicitud · Resumen',
  'poliza:enviada': 'Solicitud enviada',
  'poliza:documentos_pendientes': 'Enviada, faltan documentos',
  terminos: 'Términos y condiciones',
  estado: 'Estado de la solicitud',
  consultar: 'Consultar solicitud',
  acceso: 'Acceso',
}
export const nombrePantalla = (p: string | null | undefined) => (p ? PANTALLAS[p] ?? p : '—')

export const ERRORES: Record<string, string> = {
  iniciar_error: 'Al pedir el código',
  otp_error: 'Al validar el código',
  cotizacion_error: 'Al cotizar',
  poliza_error: 'Al enviar la solicitud',
}

export const TIPOS_CLICK: Record<string, string> = {
  boton: 'Botón',
  cta: 'Botón principal',
  enlace: 'Enlace',
  opcion: 'Opción',
  casilla: 'Casilla',
  desplegable: 'Desplegable',
  campo: 'Campo',
  archivo: 'Archivo',
}

export const fmt = (n: number | null | undefined) => (n === null || n === undefined ? '—' : n.toLocaleString('es-AR'))
export const pct = (n: number | null | undefined) =>
  n === null || n === undefined ? '—' : `${n.toLocaleString('es-AR')}%`
export const seg = (s: number | null | undefined) =>
  s === null || s === undefined
    ? '—'
    : s >= 60
      ? `${Math.floor(s / 60)} min ${Math.round(s % 60)} s`
      : s < 10
        ? `${s.toLocaleString('es-AR', { maximumFractionDigits: 1 })} s`
        : `${Math.round(s)} s`

// ── Gravedad: rojo = acá se traba la gente · amarillo = a revisar ──────────────
// Umbrales FIJOS (no relativos a la peor pantalla): así una pantalla que anda bien
// no se pinta de rojo sólo por ser la "menos buena".
export type Nivel = 'mal' | 'atencion' | 'ok'

/** Con menos visitas que esto no se marca nada: todavía no alcanza para concluir. */
export const MIN_VISITAS = 3

/** [amarillo desde, rojo desde] */
export const UMBRALES = {
  se_van_pct: [20, 40], // % de visitas que cierran o se van en la pantalla
  caida_pct: [20, 40], // % que se pierde de un paso del embudo al siguiente
  sin_completar_por_visita: [0.2, 0.5], // intentos de avanzar con obligatorios vacíos
  cuestan_por_visita: [0.2, 0.5], // veces que alguien tardó más de 20 s en un campo
  recargas_por_visita: [0.3, 0.6],
  errores_por_visita: [0.001, 0.2], // cualquier error ya es «a revisar»
  error_campo_pct: [20, 40], // % de veces que un campo quedó con error
  espera_s: [3, 8], // respuesta del servidor
  tiempo_campo_s: [12, 25], // segundos promedio para completar un campo (mapa visual)
  sin_accion_por_visita: [0.2, 0.5], // toques en algo que no hace nada (mapa visual)
} as const satisfies Record<string, readonly [number, number]>

export function nivelDe(valor: number | null | undefined, [amarillo, rojo]: readonly [number, number]): Nivel | null {
  if (valor === null || valor === undefined || Number.isNaN(valor) || valor <= 0) return null
  return valor >= rojo ? 'mal' : valor >= amarillo ? 'atencion' : 'ok'
}

/** Lo que hace falta de una fila de «Pantalla por pantalla» para saber su gravedad. */
export interface FilaGravedad {
  vistas: number
  abandono_pct: number | null
  recargas: number
  bloqueos_siguiente: number
  campos_lentos: number
  errores: number
}

/**
 * Lo peor de una pantalla, con las mismas reglas que las columnas de «Pantalla por
 * pantalla»: rojo si alguna métrica está en rojo, amarillo si hay alguna a revisar.
 */
export function peorNivelPantalla(f: FilaGravedad): 'mal' | 'atencion' | null {
  const porVisita = (n: number) => (n && f.vistas ? n / f.vistas : n || 0)
  const conDatos = f.vistas >= MIN_VISITAS
  const niveles = [
    conDatos ? nivelDe(f.abandono_pct, UMBRALES.se_van_pct) : null,
    conDatos ? nivelDe(porVisita(f.recargas), UMBRALES.recargas_por_visita) : null,
    conDatos ? nivelDe(porVisita(f.bloqueos_siguiente), UMBRALES.sin_completar_por_visita) : null,
    conDatos ? nivelDe(porVisita(f.campos_lentos), UMBRALES.cuestan_por_visita) : null,
    f.errores > 0 ? nivelDe(porVisita(f.errores), UMBRALES.errores_por_visita) : null,
  ]
  return niveles.includes('mal') ? 'mal' : niveles.includes('atencion') ? 'atencion' : null
}

export const ESTILO: Record<Nivel, { celda: string; chip: string; texto: string; punto: string; borde: string }> = {
  mal: {
    celda: 'bg-red-100 font-semibold text-red-900 dark:bg-red-950/60 dark:text-red-200',
    chip: 'border-red-300 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950/50 dark:text-red-200',
    texto: 'text-red-700 dark:text-red-400',
    punto: 'bg-red-500',
    borde: 'border-red-400 dark:border-red-800',
  },
  atencion: {
    celda: 'bg-amber-100 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200',
    chip: 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200',
    texto: 'text-amber-700 dark:text-amber-400',
    punto: 'bg-amber-400',
    borde: 'border-amber-300 dark:border-amber-800',
  },
  ok: { celda: '', chip: '', texto: '', punto: 'bg-emerald-500', borde: '' },
}

type PropsCalor = {
  texto: string
  detalle: string
  /** null/'ok' = sin color de alarma. */
  nivel?: Nivel | null
}

const alerta = (nivel?: Nivel | null) => (nivel && nivel !== 'ok' ? ESTILO[nivel] : null)
const PREFIJO_LECTOR: Record<Nivel, string> = { mal: 'Problema: ', atencion: 'A revisar: ', ok: '' }

/** Celda de la tabla (pantallas anchas): roja o amarilla si hay traba, sin color si está bien. */
export function CeldaCalor({ texto, detalle, nivel }: PropsCalor) {
  return (
    <TableCell className={`text-right tabular-nums ${alerta(nivel)?.celda ?? ''}`} title={detalle}>
      {nivel && <span className="sr-only">{PREFIJO_LECTOR[nivel]}</span>}
      {texto}
    </TableCell>
  )
}

/** La misma métrica como tarjetita (celular / tablet, donde la tabla no entra). */
export function ChipCalor({ titulo, texto, detalle, nivel }: PropsCalor & { titulo: string }) {
  return (
    <div className={`min-w-0 rounded-md border px-2.5 py-1.5 ${alerta(nivel)?.chip ?? ''}`} title={detalle}>
      <dt className="truncate text-[11px] opacity-80">{titulo}</dt>
      <dd className="text-sm font-semibold tabular-nums">
        {nivel && <span className="sr-only">{PREFIJO_LECTOR[nivel]}</span>}
        {texto}
      </dd>
    </div>
  )
}

/** Signo de ayuda: al pasar el mouse (o con el lector de pantalla) explica qué es. */
export function Ayuda({ texto }: { texto: string }) {
  return (
    <span
      role="img"
      aria-label={texto}
      title={texto}
      tabIndex={0}
      className="ml-1 inline-flex size-3.5 shrink-0 cursor-help items-center justify-center rounded-full border align-middle text-[9px] font-semibold text-muted-foreground"
    >
      ?
    </span>
  )
}

/** Punto de color de la gravedad. */
export function Punto({ nivel }: { nivel: Nivel }) {
  return <span aria-hidden="true" className={`inline-block size-2.5 shrink-0 rounded-full ${ESTILO[nivel].punto}`} />
}

// ── Textos para alguien que no conoce los términos ─────────────────────────────
export const AYUDA = {
  visitas:
    'Una visita es cada vez que alguien entra y navega. Si deja de usar la página 30 minutos, cuando vuelve cuenta como otra visita.',
  personas: 'Navegadores distintos: el mismo celular cuenta como una persona aunque entre varias veces.',
  veces: 'Cuántas veces se abrió la pantalla, contando recargas y volver atrás.',
  tiempo: 'Cuánto tiempo, en promedio, estuvo la persona en la pantalla con la página a la vista.',
  se_van: 'De cada 100 visitas que llegaron a esta pantalla, cuántas cerraron o se fueron sin seguir. Recargar no cuenta.',
  recargas: 'Veces que apretaron «recargar» en esta pantalla. Muchas recargas suelen indicar que algo no carga o no responde.',
  sin_completar: 'Veces que tocaron «Siguiente» o «Continuar» con datos obligatorios sin completar.',
  cuestan: 'Veces que alguien estuvo más de 20 segundos en un mismo campo: ese dato cuesta completarlo.',
  errores: 'Errores al enviar o consultar (por ejemplo, una falla del servidor).',
  otra_app: 'Visitas que salieron un momento a otra app o pestaña (por ejemplo, a buscar el DNI o el código). No siempre es malo.',
  bronca: 'Clarity: clicks repetidos y rápidos en el mismo lugar (la persona se impacienta).',
  no_responde: 'Clarity: clicks en algo que parece un botón pero no hace nada.',
  vuelven: 'Clarity: entraron a la pantalla y volvieron atrás enseguida.',
  scroll: 'Clarity: hasta qué parte de la página bajan en promedio.',
} as const

/** Qué significa cada paso del embudo, en palabras. */
export const AYUDA_PASOS: Record<string, string> = {
  landing: 'Personas que vieron la página de presentación.',
  iniciar: 'Abrieron el formulario donde se cargan nombre, apellido, WhatsApp y localidad.',
  iniciar_submit: 'Completaron el formulario y pidieron el código por WhatsApp.',
  otp_verificado: 'Cargaron bien el código que les llegó por WhatsApp.',
  cotizacion_generada: 'Vieron los precios de los planes (cotizaron o retomaron una cotización).',
  plan_elegido: 'Eligieron un plan.',
  poliza_paso_datos: 'Empezaron la solicitud: datos personales.',
  poliza_paso_integrantes: 'Llegaron a integrantes y fotos del DNI.',
  poliza_paso_salud: 'Llegaron a la declaración de salud.',
  poliza_paso_resumen: 'Llegaron al resumen final.',
  poliza_generada: 'Enviaron la solicitud. ¡Objetivo cumplido!',
}

/** Motivo técnico de un error, en palabras. */
export function motivoSimple(m: string | null | undefined): string {
  if (!m || m === 'sin_motivo') return 'sin detalle'
  const u = m.toUpperCase()
  if (u.includes('INTERNAL') || /^5\d\d$/.test(m)) return 'falla del servidor'
  if (u.includes('RATE') || m === '429') return 'demasiados intentos seguidos'
  if (u === 'RED' || u.includes('NETWORK') || u.includes('TIMEOUT')) return 'sin conexión o tardó demasiado'
  if (u.includes('VALIDACION') || m === '422' || m === '400') return 'datos rechazados'
  if (m === '401' || m === '403') return 'sesión vencida o sin permiso'
  if (m === '404') return 'no encontrado'
  return m
}
