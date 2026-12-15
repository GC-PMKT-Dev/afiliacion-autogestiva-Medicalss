'use client'

import { Suspense, useEffect, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { motion, AnimatePresence } from 'motion/react'
import { toast } from 'sonner'
import { Loader2, ChevronLeft, ChevronRight, Send, CheckCircle2, AlertCircle, X } from 'lucide-react'
import { AutogestionShell, PrimaryButton } from '@/components/autogestion/chrome'
import { RequireCliente } from '@/components/autogestion/RequireCliente'
import apiCliente from '@/lib/api-cliente'
import { BASE_PATH, ENDPOINTS } from '@/lib/config'
import { PasoDatos, faltantesDatos } from '@/components/autogestion/poliza/PasoDatos'
import { PasoIntegrantes, faltantesIntegrantes } from '@/components/autogestion/poliza/PasoIntegrantes'
import { PasoSalud, coberturaAPoliza, faltantesSalud } from '@/components/autogestion/poliza/PasoSalud'
import { PasoResumen, ID_TERMINOS } from '@/components/autogestion/poliza/PasoResumen'
import { RevisionSolicitudModal } from '@/components/autogestion/poliza/RevisionSolicitud'
import { ResumenFaltantes, type CampoFaltante, type SolicitudFoco } from '@/components/autogestion/poliza/faltantes'
import { calcularProgresoPoliza, detalleProgresoPoliza } from '@/components/autogestion/poliza/progreso'
import { emptyDatosPersonales, type DatosPersonales, type IntegranteForm, type SaludPersona } from '@/components/autogestion/poliza/types'
import { buildCuestionarioVacio } from '@/components/autogestion/poliza/preguntasSalud'
import { NACIONALIDAD_DEFAULT, normalizarNacionalidad } from '@/lib/nacionalidades'
import {
  POLIZA_BORRADOR_VERSION,
  descartarBorrador,
  docRemotoDesdeApi,
  eliminarDocumentoBorrador,
  esDocRemoto,
  guardarBorrador,
  marcarSubida,
  obtenerBorrador,
  subirDocumentoBorrador,
  urlDocumentoBorrador,
  type BorradorApi,
  type DocRemoto,
  type DocValor,
} from '@/lib/poliza-borrador'
import { campoSeguro, clarity, registrarEvento, registrarVista, trackEvent } from '@/lib/analytics'

const STEP_LABELS = ['Datos', 'Integrantes', 'Salud', 'Resumen']
// Slug de cada paso en la URL (?paso=) y en los eventos de analítica: los 4
// pasos comparten URL y así cada uno tiene su propio mapa de calor en Clarity.
const STEP_SLUGS = ['datos', 'integrantes', 'salud', 'resumen'] as const

interface CotizacionDetalle {
  persona: string
  vinculo: string
  edad: number
  tipo_afiliacion_id?: number
}

type TipoDocumento = 'dni_frente' | 'dni_dorso' | 'recibo_sueldo' | 'constancia_afip'

interface Documento {
  /** Archivo local o documento del borrador (se baja al momento de subirlo). */
  valor: DocValor
  tipo_documento: TipoDocumento
  integrante_index?: number
  /** Nombre de la persona a la que pertenece el doc (para la lista de reintento). */
  persona: string
}

const DOC_TIPO_LABEL: Record<TipoDocumento, string> = {
  dni_frente: 'DNI (frente)',
  dni_dorso: 'DNI (dorso)',
  recibo_sueldo: 'Recibo de sueldo',
  constancia_afip: 'Constancia de AFIP',
}

interface Cotizacion {
  id: number
  plan_nombre: string
  total_final: number
  medio_pago?: string | null
  /** DECIMAL de MySQL: llega como string ("0.350"). */
  descuento_medio_pago?: string | number | null
  detalles: CotizacionDetalle[]
}

/** Lo que se guarda en polizas_borrador.datos (los archivos van aparte). */
interface DatosBorrador {
  version?: number
  step?: number
  datosPersonales?: DatosPersonales
  integrantes?: IntegranteForm[]
  salud?: SaludPersona[]
  terminosAceptados?: boolean
}

type EstadoGuardado = 'idle' | 'guardando' | 'guardado' | 'error'

const CAMPO_DOC = { dni_frente: 'dniFrente', dni_dorso: 'dniDorso', recibo_sueldo: 'reciboSueldo' } as const

function splitNombre(persona: string): { nombre: string; apellido: string } {
  const partes = (persona || '').trim().split(/\s+/)
  if (partes.length <= 1) return { nombre: persona || '', apellido: '' }
  return { nombre: partes[0], apellido: partes.slice(1).join(' ') }
}

function vinculoDetalleToForm(vinculo: string): string {
  const v = (vinculo || '').toLowerCase()
  if (v.includes('conyuge') || v.includes('cónyuge') || v.includes('pareja')) return 'pareja/conyuge'
  if (v.includes('hijo')) return 'hijo/a'
  return 'familiar a cargo'
}

function nuevoIntegrante(detalle?: CotizacionDetalle): IntegranteForm {
  const { nombre, apellido } = detalle ? splitNombre(detalle.persona) : { nombre: '', apellido: '' }
  return {
    id: `int-${Math.random().toString(36).slice(2)}`,
    nombre,
    apellido,
    vinculo: detalle ? vinculoDetalleToForm(detalle.vinculo) : 'familiar a cargo',
    dni: '',
    cuil: '',
    fecha_nacimiento: '',
    edad: detalle ? String(detalle.edad) : '',
    edadCotizada: detalle ? String(detalle.edad) : '',
    sexo: '',
    nacionalidad: NACIONALIDAD_DEFAULT,
    email: '',
    peso: '',
    altura: '',
    dniFrente: null,
    dniDorso: null,
    reciboSueldo: null,
  }
}

function nuevaSaludPersona(id: string, nombre: string, esMujer: boolean): SaludPersona {
  return {
    id,
    nombre: nombre || 'Sin nombre',
    esMujer,
    cuestionario: buildCuestionarioVacio(esMujer),
    cobertura: '',
    coberturaFechaDesde: '',
    coberturaFechaHasta: '',
    coberturaMotivoBaja: '',
    medicacion: '',
    datosAdicionales: '',
    medicoTratante: '',
    institucionesAnteriores: '',
    menstruacion: {
      corresponde: 'si',
      fecha: '',
      detalle: '',
    },
  }
}

const normalizarNombre = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase()

/** Archivo para subir a la póliza: el local tal cual; el del borrador se baja. */
async function archivoParaSubir(valor: DocValor): Promise<File | null> {
  if (!valor) return null
  if (valor instanceof File) return valor
  try {
    const url = await urlDocumentoBorrador(valor.id)
    const blob = await fetch(url).then((r) => r.blob())
    return new File([blob], valor.nombre, { type: valor.mime })
  } catch {
    return null
  }
}

function IndicadorGuardado({ estado }: { estado: EstadoGuardado }) {
  if (estado === 'idle') return null
  if (estado === 'guardando') {
    return (
      <span className="flex items-center gap-1 text-brand-muted">
        <Loader2 className="h-3 w-3 animate-spin" /> Guardando…
      </span>
    )
  }
  if (estado === 'error') {
    return (
      <span className="flex items-center gap-1 text-amber-700">
        <AlertCircle className="h-3 w-3" /> No se pudo guardar. Revisá tu conexión.
      </span>
    )
  }
  return (
    <span className="flex items-center gap-1 text-brand-text">
      <CheckCircle2 className="h-3 w-3" /> Guardado
    </span>
  )
}

function PolizaContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const cotizacionId = searchParams.get('cotizacion_id')

  const [cargando, setCargando] = useState(true)
  const [cotizacion, setCotizacion] = useState<Cotizacion | null>(null)
  const [step, setStep] = useState(1)
  const stepHeadingRef = useRef<HTMLHeadingElement>(null)
  const [enviando, setEnviando] = useState(false)
  const [polizaCreada, setPolizaCreada] = useState<{ numero_poliza: string; estado_url?: string } | null>(null)
  // Póliza creada pero con documentos que fallaron: se ofrece reintentar la
  // subida (contra el poliza_id ya existente) en vez de mentir "¡éxito!".
  const [envioParcial, setEnvioParcial] = useState<
    { numeroPoliza: string; polizaId: number; estadoUrl?: string; fallidos: Documento[] } | null
  >(null)
  const [reintentando, setReintentando] = useState(false)

  const [datosPersonales, setDatosPersonales] = useState<DatosPersonales>(emptyDatosPersonales)
  const [dniFrenteTitular, setDniFrenteTitular] = useState<DocValor>(null)
  const [dniDorsoTitular, setDniDorsoTitular] = useState<DocValor>(null)
  const [reciboSueldoTitular, setReciboSueldoTitular] = useState<DocValor>(null)
  const [integrantes, setIntegrantes] = useState<IntegranteForm[]>([])
  const [salud, setSalud] = useState<SaludPersona[]>([])
  const [terminosAceptados, setTerminosAceptados] = useState(false)

  // Borrador en el servidor (datos + fotos). El autoguardado se activa recién
  // cuando ya se cargó (o restauró) el form, para no pisar el borrador guardado
  // con el estado en blanco del primer render.
  const [autosaveOn, setAutosaveOn] = useState(false)
  const [estadoGuardado, setEstadoGuardado] = useState<EstadoGuardado>('idle')
  const [borradorRetomado, setBorradorRetomado] = useState<{ progreso: number } | null>(null)
  const [confirmarReinicio, setConfirmarReinicio] = useState(false)
  // Form precargado desde la cuenta y la cotización (para "Empezar de nuevo").
  const baseRef = useRef<{ datosPersonales: DatosPersonales; integrantes: IntegranteForm[] } | null>(null)
  // slot → id del documento guardado que el form conoce (detecta los quitados).
  const docsGuardadosRef = useRef(new Map<string, number>())
  // Archivos locales ya enviados al borrador (evita subir dos veces el mismo).
  const subidosRef = useRef(new WeakSet<File>())
  // Valor actual de cada slot, para resolver subidas que terminan tarde.
  const slotsRef = useRef(new Map<string, DocValor>())

  const docExtraTitular: { tipo: 'recibo_sueldo' | 'constancia_afip'; label: string } | null =
    datosPersonales.tipo_afiliacion === '2'
      ? { tipo: 'recibo_sueldo', label: 'Recibo de sueldo' }
      : datosPersonales.tipo_afiliacion === '3'
        ? { tipo: 'constancia_afip', label: 'Constancia de AFIP' }
        : null

  const entradaProgreso = {
    datosPersonales,
    docExtraTitular,
    dniFrenteTitular,
    dniDorsoTitular,
    reciboSueldoTitular,
    integrantes,
    salud,
    terminosAceptados,
  }
  const progreso = calcularProgresoPoliza(entradaProgreso)

  /** Restaura el borrador sobre el form precargado de la cotización actual. */
  const restaurarBorrador = (
    borrador: BorradorApi,
    cot: Cotizacion,
    datosBase: DatosPersonales,
    integrantesBase: IntegranteForm[],
  ) => {
    const d = borrador.datos as DatosBorrador
    const mismaCotizacion = borrador.cotizacion_id === cot.id

    // Lo cargado, pero identidad (cuenta) y lo cotizado (edad, tipo, medio de
    // pago) salen siempre de la cuenta y de la cotización actual.
    setDatosPersonales({
      ...datosBase,
      ...(d.datosPersonales ?? {}),
      // El de la cuenta si ya lo tiene; en el alta por teléfono lo carga acá la persona.
      dni: datosBase.dni || d.datosPersonales?.dni || '',
      telefono: datosBase.telefono,
      edad: datosBase.edad,
      tipo_afiliacion: datosBase.tipo_afiliacion,
      // Borradores viejos guardaban 'argentina' / 'otra': se pasan al diccionario.
      nacionalidad: normalizarNacionalidad(d.datosPersonales?.nacionalidad ?? datosBase.nacionalidad),
      forma_pago: datosBase.forma_pago || d.datosPersonales?.forma_pago || '',
    })

    const guardados = (d.integrantes ?? []).map((i) => ({
      ...i,
      nacionalidad: normalizarNacionalidad(i.nacionalidad),
      dniFrente: null,
      dniDorso: null,
      reciboSueldo: null,
    }))
    let ints: IntegranteForm[]
    if (mismaCotizacion) {
      ints = guardados
    } else {
      // Recotizó: la lista sale de la cotización nueva y se recuperan por nombre
      // los datos (y fotos) de quienes ya estaban cargados.
      const usados = new Set<string>()
      ints = integrantesBase.map((base) => {
        const previo = guardados.find(
          (g) => !usados.has(g.id) && normalizarNombre(`${g.nombre} ${g.apellido}`) === normalizarNombre(`${base.nombre} ${base.apellido}`),
        )
        if (!previo) return base
        usados.add(previo.id)
        return { ...previo, vinculo: base.vinculo, edad: base.edad, edadCotizada: base.edadCotizada }
      })
    }

    const porSlot = new Map(borrador.documentos.map((doc) => [doc.slot, docRemotoDesdeApi(doc)]))
    const docDe = (slot: string): DocRemoto | null => porSlot.get(slot) ?? null
    setDniFrenteTitular(docDe('titular:dni_frente'))
    setDniDorsoTitular(docDe('titular:dni_dorso'))
    setReciboSueldoTitular(docDe('titular:recibo_sueldo'))
    setIntegrantes(
      ints.map((i) => ({
        ...i,
        dniFrente: docDe(`int:${i.id}:dni_frente`),
        dniDorso: docDe(`int:${i.id}:dni_dorso`),
        reciboSueldo: docDe(`int:${i.id}:recibo_sueldo`),
      })),
    )

    if (Array.isArray(d.salud)) setSalud(d.salud)
    const stepGuardado = typeof d.step === 'number' ? Math.min(4, Math.max(1, d.step)) : 1
    // Si cambió la cotización, se vuelve como mucho a integrantes para revisarlos
    // (la DDJJ se rearma al pasar al paso de salud).
    setStep(mismaCotizacion ? stepGuardado : Math.min(stepGuardado, 2))
    setTerminosAceptados(mismaCotizacion && Boolean(d.terminosAceptados))
    // Al volver de los términos (en la misma pestaña) no hace falta el aviso.
    if (searchParams.get('desde') !== 'terminos') setBorradorRetomado({ progreso: borrador.progreso })
    trackEvent('poliza_borrador_retomado', { progreso: borrador.progreso, misma_cotizacion: mismaCotizacion })
  }

  useEffect(() => {
    if (!cotizacionId) {
      toast.error('Falta seleccionar un plan.')
      router.replace('/autogestion/cotizador')
      return
    }
    Promise.all([
      apiCliente.get(`${ENDPOINTS.CLIENTES}/me`),
      apiCliente.get(`${ENDPOINTS.CLIENTES}/cotizaciones`),
      obtenerBorrador().catch(() => null),
    ])
      .then(([meRes, cotRes, borrador]) => {
        const me = meRes.data
        const cot = (cotRes.data ?? []).find((c: any) => String(c.id) === cotizacionId)
        if (!cot) {
          toast.error('No encontramos esa cotización.')
          router.replace('/autogestion/cotizador')
          return
        }
        setCotizacion(cot)

        const titularDetalle = (cot.detalles ?? []).find((d: any) => (d.vinculo || '').toLowerCase() === 'titular')
        const datosBase: DatosPersonales = {
          ...emptyDatosPersonales,
          nombre: me.nombre ?? '',
          apellido: me.apellido ?? '',
          dni: me.dni ?? '',
          telefono: me.telefono ?? '',
          localidad: me.localidad ?? '',
          // Email traído del flow (o del alta); si no lo cargó, queda editable.
          email: me.correo || emptyDatosPersonales.email,
          edad: titularDetalle ? String(titularDetalle.edad) : emptyDatosPersonales.edad,
          tipo_afiliacion: titularDetalle?.tipo_afiliacion_id
            ? String(titularDetalle.tipo_afiliacion_id)
            : emptyDatosPersonales.tipo_afiliacion,
          // La forma de pago se prefilla con el medio elegido en la cotización.
          forma_pago: cot.medio_pago || emptyDatosPersonales.forma_pago,
        }
        const familiares = (cot.detalles ?? []).filter((d: any) => (d.vinculo || '').toLowerCase() !== 'titular')
        const integrantesBase = familiares.map((d: any) => nuevoIntegrante(d))
        baseRef.current = { datosPersonales: datosBase, integrantes: integrantesBase }

        if (borrador && Object.keys(borrador.datos ?? {}).length > 0) {
          restaurarBorrador(borrador, cot, datosBase, integrantesBase)
        } else {
          setDatosPersonales(datosBase)
          setIntegrantes(integrantesBase)
        }
        setAutosaveOn(true)
      })
      .catch(() => {
        toast.error('No pudimos cargar tu cotización.')
        router.replace('/autogestion/cotizador')
      })
      .finally(() => setCargando(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cotizacionId])

  // Analítica: el paso actual (o la pantalla final) queda en la URL como
  // ?paso=… para que Clarity arme un mapa de calor por paso. replaceState no
  // navega ni recarga; el efecto de carga de arriba sólo depende de cotizacionId.
  const pantallaPoliza: string = polizaCreada ? 'enviada' : envioParcial ? 'documentos_pendientes' : STEP_SLUGS[step - 1]
  useEffect(() => {
    if (cargando || !cotizacion) return
    const url = new URL(window.location.href)
    if (url.searchParams.get('paso') !== pantallaPoliza) {
      url.searchParams.set('paso', pantallaPoliza)
      window.history.replaceState(null, '', url)
    }
    registrarVista()
    const slug = STEP_SLUGS[step - 1]
    if (pantallaPoliza === slug) trackEvent(`poliza_paso_${slug}`, { paso: slug })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cargando, cotizacion, pantallaPoliza])

  // ── Autoguardado de los datos (debounce) ──────────────────────────────────
  const guardarDatosAhora = (): Promise<void> => {
    if (!autosaveOn || !cotizacion) return Promise.resolve()
    setEstadoGuardado('guardando')
    return guardarBorrador({
      cotizacion_id: cotizacion.id,
      progreso,
      progreso_detalle: detalleProgresoPoliza(entradaProgreso),
      datos: {
        version: POLIZA_BORRADOR_VERSION,
        step,
        datosPersonales,
        integrantes: integrantes.map(({ dniFrente, dniDorso, reciboSueldo, ...rest }) => rest),
        salud,
        terminosAceptados,
      },
    })
      .then(() => setEstadoGuardado('guardado'))
      .catch((err) => {
        // Solicitud ya generada (p.ej. otra pestaña): no hay nada que guardar.
        if (err?.response?.data?.code === 'POLIZA_YA_EXISTE') return
        setEstadoGuardado('error')
      })
  }

  useEffect(() => {
    if (!autosaveOn || !cotizacion) return
    const t = setTimeout(guardarDatosAhora, 1000)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    // Los documentos del titular también: cambian el avance de documentación.
  }, [autosaveOn, cotizacion, step, datosPersonales, integrantes, salud, terminosAceptados, dniFrenteTitular, dniDorsoTitular, reciboSueldoTitular])

  // ── Autoguardado de los documentos (apenas se eligen) ─────────────────────
  const slotsActuales = (): [string, DocValor][] => {
    const lista: [string, DocValor][] = [
      ['titular:dni_frente', dniFrenteTitular],
      ['titular:dni_dorso', dniDorsoTitular],
      ['titular:recibo_sueldo', reciboSueldoTitular],
    ]
    integrantes.forEach((i) =>
      lista.push(
        [`int:${i.id}:dni_frente`, i.dniFrente],
        [`int:${i.id}:dni_dorso`, i.dniDorso],
        [`int:${i.id}:recibo_sueldo`, i.reciboSueldo],
      ),
    )
    return lista
  }

  /** Cambia el File local del slot por el documento guardado, si sigue siendo ese. */
  const marcarDocGuardado = (slot: string, file: File, remoto: DocRemoto) => {
    const [duenio, parte1, parte2] = slot.split(':')
    if (duenio === 'titular') {
      const setter =
        parte1 === 'dni_frente' ? setDniFrenteTitular : parte1 === 'dni_dorso' ? setDniDorsoTitular : setReciboSueldoTitular
      setter((prev) => (prev === file ? remoto : prev))
      return
    }
    const campo = CAMPO_DOC[parte2 as keyof typeof CAMPO_DOC]
    setIntegrantes((prev) =>
      prev.map((i) => {
        if (i.id !== parte1 || i[campo] !== file) return i
        return campo === 'dniFrente'
          ? { ...i, dniFrente: remoto }
          : campo === 'dniDorso'
            ? { ...i, dniDorso: remoto }
            : { ...i, reciboSueldo: remoto }
      }),
    )
  }

  useEffect(() => {
    if (!autosaveOn) return
    const actuales = slotsActuales()
    slotsRef.current = new Map(actuales)

    for (const [slot, valor] of actuales) {
      if (esDocRemoto(valor)) {
        docsGuardadosRef.current.set(slot, valor.id)
      } else if (valor instanceof File && !subidosRef.current.has(valor)) {
        subidosRef.current.add(valor)
        marcarSubida(valor, 'subiendo')
        setEstadoGuardado('guardando')
        subirDocumentoBorrador(slot, valor, cotizacion?.id ?? null)
          .then((remoto) => {
            const actual = slotsRef.current.get(slot)
            if (actual === valor) {
              docsGuardadosRef.current.set(slot, remoto.id)
              marcarDocGuardado(slot, valor, remoto)
            } else if (actual == null) {
              // Lo quitaron (o quitaron al integrante) mientras se subía.
              eliminarDocumentoBorrador(remoto.id).catch(() => {})
            }
            // Si ya eligieron otro archivo, esa subida reemplaza a esta en el servidor.
            setEstadoGuardado('guardado')
          })
          .catch((err) => {
            marcarSubida(valor, 'error')
            setEstadoGuardado('error')
            const mensaje = err?.response?.data?.message
            if (mensaje && err?.response?.status === 400) toast.error('No pudimos guardar el archivo', { description: mensaje })
          })
      }
    }

    // Documentos guardados que ya no están en el form (quitados o de un
    // integrante eliminado): se borran del borrador. Un slot con un File nuevo
    // no se borra: la subida reemplaza al anterior.
    for (const [slot, id] of Array.from(docsGuardadosRef.current)) {
      const valor = slotsRef.current.get(slot)
      if (valor == null) {
        docsGuardadosRef.current.delete(slot)
        eliminarDocumentoBorrador(id).catch(() => {})
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autosaveOn, dniFrenteTitular, dniDorsoTitular, reciboSueldoTitular, integrantes])

  const empezarDeNuevo = async () => {
    const base = baseRef.current
    if (!base) return
    setAutosaveOn(false)
    try {
      await descartarBorrador()
    } catch {
      toast.error('No pudimos borrar lo guardado. Probá de nuevo en un momento.')
      setAutosaveOn(true)
      return
    }
    docsGuardadosRef.current.clear()
    setDatosPersonales(base.datosPersonales)
    setIntegrantes(base.integrantes.map((i) => ({ ...i })))
    setDniFrenteTitular(null)
    setDniDorsoTitular(null)
    setReciboSueldoTitular(null)
    setSalud([])
    setTerminosAceptados(false)
    setStep(1)
    setBorradorRetomado(null)
    setConfirmarReinicio(false)
    setEstadoGuardado('idle')
    setAutosaveOn(true)
    trackEvent('poliza_borrador_descartado', {})
  }

  // Reconstruye el paso de salud a partir del titular + integrantes vigentes,
  // preservando por id las respuestas ya cargadas (el usuario puede volver
  // atrás y agregar/quitar integrantes entre el paso 2 y el 3).
  const syncSalud = () => {
    setSalud((prev) => {
      const porId = new Map(prev.map((p) => [p.id, p]))
      const nueva: SaludPersona[] = []

      const esMujerTitular = datosPersonales.sexo === 'femenino'
      const nombreTitular = `${datosPersonales.nombre} ${datosPersonales.apellido}`.trim() || 'Titular'
      const existenteTitular = porId.get('titular')
      nueva.push(
        existenteTitular
          ? { ...existenteTitular, nombre: nombreTitular, esMujer: esMujerTitular }
          : nuevaSaludPersona('titular', nombreTitular, esMujerTitular),
      )

      integrantes.forEach((i) => {
        const esMujer = i.sexo === 'femenino'
        const nombre = `${i.nombre} ${i.apellido}`.trim() || 'Integrante'
        const existente = porId.get(i.id)
        nueva.push(existente ? { ...existente, nombre, esMujer } : nuevaSaludPersona(i.id, nombre, esMujer))
      })

      return nueva
    })
  }

  // La cotización fue para un plan individual si no trae integrantes además del titular.
  const cotizoIndividual =
    !!cotizacion && (cotizacion.detalles ?? []).filter((d) => (d.vinculo || '').toLowerCase() !== 'titular').length === 0

  // Obligatorios pendientes del paso actual. «Siguiente» / «Generar» no se
  // deshabilitan: si falta algo, se marcan los campos, se listan y se lleva el
  // foco al primero.
  const faltantes: CampoFaltante[] =
    step === 1
      ? faltantesDatos(datosPersonales)
      : step === 2
        ? faltantesIntegrantes(integrantes)
        : step === 3
          ? faltantesSalud(salud)
          : terminosAceptados
            ? []
            : [{ id: ID_TERMINOS, label: 'Aceptar los términos y condiciones', grupo: 'Resumen' }]
  const [erroresVisibles, setErroresVisibles] = useState<Record<number, boolean>>({})
  const [foco, setFoco] = useState<SolicitudFoco | null>(null)
  const mostrarErrores = !!erroresVisibles[step]
  const irACampo = (id: string) => setFoco({ id, n: Date.now() })

  /** Si al paso le falta algo: lo marca, avisa y enfoca lo primero. Devuelve si se puede seguir. */
  const validarPaso = () => {
    if (faltantes.length === 0) return true
    // Qué campos frenan el «Siguiente»: id y label del campo pasados por
    // campoSeguro (en salud se reducen a genéricos), nunca valores.
    const paso = STEP_SLUGS[step - 1]
    const pantalla = `poliza:${paso}`
    const campos = faltantes.slice(0, 10).map((f) => campoSeguro(f.id, f.label))
    clarity('set', 'campo_faltante', campos.map((c) => `${paso}:${c.campo}`))
    campos.forEach((c) => registrarEvento('campo_faltante', { pantalla, campo: c.campo, etiqueta: c.etiqueta }))
    trackEvent('poliza_paso_incompleto', { paso, valor: faltantes.length })
    setErroresVisibles((prev) => ({ ...prev, [step]: true }))
    const detalle = faltantes.length === 1 ? faltantes[0].label : `Empezá por: ${faltantes[0].label}`
    toast.error(faltantes.length === 1 ? 'Te falta completar un dato' : `Te falta completar ${faltantes.length} datos`, {
      // En salud el label nombra la pregunta (y puede delatar un SÍ): no se graba en Clarity.
      description: step === 3 ? <span data-clarity-mask="true">{detalle}</span> : detalle,
    })
    irACampo(faltantes[0].id)
    return false
  }

  // a11y: al cambiar de paso, el foco va al encabezado del paso (no se queda en
  // el botón "Siguiente" fuera de pantalla) y se sube el scroll.
  const irAPaso = (s: number) => {
    setFoco(null)
    setStep(s)
    window.scrollTo({ top: 0, behavior: 'smooth' })
    requestAnimationFrame(() => stepHeadingRef.current?.focus())
  }
  const handleNext = () => {
    if (!validarPaso()) return
    if (step === 2) syncSalud()
    irAPaso(Math.min(4, step + 1))
  }
  const handlePrev = () => {
    if (step === 1) {
      // Desde el primer paso se vuelve al cotizador. Se guarda ya (el
      // autoguardado tiene debounce y el unmount lo cancelaría).
      guardarDatosAhora()
      router.push('/autogestion/cotizador')
      return
    }
    irAPaso(step - 1)
  }

  // Sube una tanda de documentos de forma secuencial y devuelve los que fallaron.
  // La reconciliación del flag denormalizado (polizas.documentos_*) la hace el
  // backend al guardar cada archivo.
  const subirDocumentos = async (polizaId: number, docs: Documento[]): Promise<Documento[]> => {
    const fallidos: Documento[] = []
    for (const doc of docs) {
      const file = await archivoParaSubir(doc.valor)
      if (!file) {
        fallidos.push(doc)
        continue
      }
      const fd = new FormData()
      fd.append('documento', file)
      fd.append('poliza_id', String(polizaId))
      fd.append('tipo_documento', doc.tipo_documento)
      if (doc.integrante_index !== undefined) fd.append('integrante_index', String(doc.integrante_index))
      try {
        await apiCliente.post(`${ENDPOINTS.CLIENTES}/polizas/documentos`, fd)
      } catch {
        fallidos.push(doc)
      }
    }
    return fallidos
  }

  const reintentarDocumentos = async () => {
    if (!envioParcial) return
    setReintentando(true)
    try {
      const fallidos = await subirDocumentos(envioParcial.polizaId, envioParcial.fallidos)
      if (fallidos.length === 0) {
        descartarBorrador().catch(() => {})
        setEnvioParcial(null)
        setPolizaCreada({ numero_poliza: envioParcial.numeroPoliza })
      } else {
        setEnvioParcial({ ...envioParcial, fallidos })
        toast.error(`Todavía quedan ${fallidos.length} documento(s) sin subir.`)
      }
    } finally {
      setReintentando(false)
    }
  }

  // Arma el payload `form` para crear la póliza.
  const construirForm = () => {
    const respuestas: Record<string, any> = {}
    const coberturaAnterior: Record<string, any> = {}
    const medicacion: Record<string, string> = {}
    const datosAdicionales: Record<string, any> = {}

    salud.forEach((persona, idx) => {
        const cuestionario: Record<string, any> = {}
        Object.entries(persona.cuestionario).forEach(([preguntaId, item]) => {
          cuestionario[preguntaId] = { respuesta: item.respuesta === true ? 'si' : 'no', detalle: item.detalle || '' }
        })
        if (persona.esMujer) {
          cuestionario['ultima_menstruacion'] = {
            corresponde: persona.menstruacion.corresponde,
            respuesta: persona.menstruacion.fecha,
            detalle: persona.menstruacion.detalle,
          }
        }
        respuestas[String(idx)] = cuestionario
        coberturaAnterior[String(idx)] = coberturaAPoliza(persona)
        // La medicación habitual ahora es una pregunta más de la DDJJ; su detalle
        // alimenta también el campo `medicacion` que lee el PDF de la póliza.
        const medHabitual = persona.cuestionario['medicacion_habitual']
        medicacion[String(idx)] = medHabitual?.respuesta === true ? medHabitual.detalle || '' : ''
        datosAdicionales[String(idx)] = {
          declaracion_adicional: persona.datosAdicionales,
          medico_tratante: persona.medicoTratante,
          instituciones_anteriores: persona.institucionesAnteriores,
        }
      })

    return {
      datos_personales: datosPersonales,
      integrantes: integrantes.map(({ dniFrente, dniDorso, reciboSueldo, ...rest }) => rest),
      // Todos los flags en false: la póliza no debe "afirmar" documentos hasta
      // que el archivo esté realmente guardado. El backend los marca true al
      // recibir cada archivo (subirDocumentoPoliza → reconciliación).
      documentos_titular: {
        dni_frente: false,
        dni_dorso: false,
        ...(docExtraTitular ? { [docExtraTitular.tipo]: false } : {}),
      },
      saludTerminos: { respuestas, coberturaAnterior, medicacion, datosAdicionales },
      declaracion_jurada: {
        datos_fisicos: {
          titular_peso: datosPersonales.peso,
          titular_altura: datosPersonales.altura,
          integrantes: integrantes.map((i) => ({ peso: i.peso, altura: i.altura })),
        },
      },
    }
  }

  // Revisión final: antes de enviar se muestran todos los datos cargados para
  // que la persona los confirme (reemplaza a la previsualización en PDF de la
  // póliza). El «Confirmar» del modal es lo que genera la solicitud.
  const [revisionAbierta, setRevisionAbierta] = useState(false)
  const abrirRevision = () => {
    setRevisionAbierta(true)
    trackEvent('poliza_revision_abierta', { integrantes: integrantes.length })
  }

  // Términos y condiciones en su propia página, que sólo se ve con sesión y en
  // el último paso (el backend lo valida contra el borrador). La pestaña se abre
  // dentro del clic —si no, el navegador la bloquea— y se navega recién con el
  // borrador guardado en este paso. window.open y no <a target="_blank">: así la
  // pestaña nueva hereda la sesión, que vive en sessionStorage.
  const [abriendoTerminos, setAbriendoTerminos] = useState(false)
  const verTerminos = async () => {
    if (abriendoTerminos) return
    trackEvent('poliza_terminos_abiertos', {})
    const pestana = window.open('', '_blank')
    setAbriendoTerminos(true)
    try {
      await guardarDatosAhora()
    } finally {
      setAbriendoTerminos(false)
    }
    if (pestana) pestana.location.href = `${BASE_PATH}/autogestion/terminos`
    else router.push('/autogestion/terminos')
  }

  const handleGenerar = async () => {
    if (!cotizacion) return
    if (!validarPaso()) {
      setRevisionAbierta(false)
      return
    }
    setEnviando(true)
    // Mientras se genera no se autoguarda (la solicitud reemplaza al borrador).
    setAutosaveOn(false)
    try {
      const form = construirForm()

      const { data } = await apiCliente.post(`${ENDPOINTS.CLIENTES}/polizas`, { cotizacion_id: cotizacion.id, form })
      const polizaId = data.id
      // Los documentos guardados en el borrador ya los adjuntó el backend.
      const adjuntados = new Set<string>(Array.isArray(data.documentos_adjuntados) ? data.documentos_adjuntados : [])

      const nombreTitular = `${datosPersonales.nombre} ${datosPersonales.apellido}`.trim() || 'Titular'
      const documentos: Documento[] = []
      const agregar = (slot: string, valor: DocValor, tipo_documento: TipoDocumento, persona: string, integrante_index?: number) => {
        if (valor && !adjuntados.has(slot)) documentos.push({ valor, tipo_documento, integrante_index, persona })
      }
      agregar('titular:dni_frente', dniFrenteTitular, 'dni_frente', nombreTitular)
      agregar('titular:dni_dorso', dniDorsoTitular, 'dni_dorso', nombreTitular)
      if (docExtraTitular) agregar('titular:recibo_sueldo', reciboSueldoTitular, docExtraTitular.tipo, nombreTitular)
      integrantes.forEach((i, idx) => {
        const nombreInt = `${i.nombre} ${i.apellido}`.trim() || `Integrante ${idx + 1}`
        agregar(`int:${i.id}:dni_frente`, i.dniFrente, 'dni_frente', nombreInt, idx)
        agregar(`int:${i.id}:dni_dorso`, i.dniDorso, 'dni_dorso', nombreInt, idx)
        if (i.vinculo === 'pareja/conyuge') agregar(`int:${i.id}:recibo_sueldo`, i.reciboSueldo, 'recibo_sueldo', nombreInt, idx)
      })

      const fallidos = await subirDocumentos(polizaId, documentos)

      trackEvent('poliza_generada', { integrantes: integrantes.length, documentos_desde_borrador: adjuntados.size })
      if (fallidos.length > 0) {
        trackEvent('poliza_documentos_incompletos', { faltantes: fallidos.length })
        setEnvioParcial({ numeroPoliza: data.numero_poliza, polizaId, estadoUrl: data.estado_url, fallidos })
      } else {
        // Si el backend conservó el borrador por algún documento que no pudo
        // adjuntar, ya se subió por acá: se limpia.
        descartarBorrador().catch(() => {})
        setPolizaCreada({ numero_poliza: data.numero_poliza, estado_url: data.estado_url })
      }
    } catch (error: any) {
      const errData = error.response?.data
      if (errData?.code === 'POLIZA_YA_EXISTE' && errData?.estado_url) {
        // Reenvío de un formulario viejo (pestaña abierta de antes de generar la
        // solicitud): ya existe la póliza, así que lo mandamos a ver su estado en
        // vez de mostrarle un error sin salida.
        window.location.href = errData.estado_url
        return
      }
      trackEvent('poliza_error', { motivo: errData?.code || error.response?.status || 'red' })
      setAutosaveOn(true)
      setRevisionAbierta(false)
      if (Array.isArray(errData?.errores) && errData.errores.length > 0) {
        errData.errores.forEach((e: string) => toast.error('Error de validación', { description: e }))
      } else {
        toast.error('Error', { description: errData?.message ?? 'No pudimos generar tu solicitud.' })
      }
    } finally {
      setEnviando(false)
    }
  }

  if (cargando) {
    return (
      <AutogestionShell>
        <div className="flex h-[60vh] items-center justify-center">
          <Loader2 className="size-6 animate-spin text-brand/40" />
        </div>
      </AutogestionShell>
    )
  }

  if (polizaCreada) {
    return (
      <AutogestionShell>
        <div className="mx-auto max-w-md rounded-brand-lg border border-line bg-white p-10 text-center shadow-sm">
          <CheckCircle2 className="mx-auto mb-4 h-12 w-12 text-brand" />
          <h2 className="text-xl font-bold tracking-tight text-heading">¡Solicitud enviada!</h2>
          <p className="mt-2 text-sm text-body">
            Tu solicitud de afiliación fue recibida correctamente y será evaluada por el equipo
            comercial y el equipo médico. Nos pondremos en contacto con vos a la brevedad.
          </p>
          <div className="mt-6 rounded-brand bg-brand-soft p-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-brand-muted">Número de solicitud</p>
            <p className="mt-1 font-mono text-lg font-bold text-ink">{polizaCreada.numero_poliza}</p>
          </div>
          {polizaCreada.estado_url && (
            <>
              <a
                href={polizaCreada.estado_url}
                className="mt-4 flex w-full items-center justify-center rounded-brand bg-brand-cta py-3 text-sm font-bold uppercase tracking-wider text-white transition-colors hover:bg-brand"
              >
                Ver estado de mi solicitud
              </a>
              <p className="mt-2 text-xs text-brand-muted">
                También te enviamos este enlace por email.
              </p>
            </>
          )}
        </div>
      </AutogestionShell>
    )
  }

  if (envioParcial) {
    return (
      <AutogestionShell>
        <div className="mx-auto max-w-md rounded-brand-lg border border-line bg-white p-10 text-center shadow-sm">
          <AlertCircle className="mx-auto mb-4 h-12 w-12 text-amber-500" />
          <h2 className="text-xl font-bold tracking-tight text-heading">
            Solicitud recibida, faltan documentos
          </h2>
          <p className="mt-2 text-sm text-body">
            Tu solicitud{' '}
            <span className="font-mono font-bold text-ink">{envioParcial.numeroPoliza}</span> quedó
            registrada, pero {envioParcial.fallidos.length} archivo
            {envioParcial.fallidos.length !== 1 ? 's' : ''} no se pudo subir.
          </p>
          <ul data-clarity-mask="true" className="mt-4 space-y-1.5 rounded-brand bg-surface-1 p-4 text-left text-xs text-body">
            {envioParcial.fallidos.map((d, i) => (
              <li key={i} className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                {DOC_TIPO_LABEL[d.tipo_documento]} — {d.persona}
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={reintentarDocumentos}
            disabled={reintentando}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-brand bg-brand-cta py-3 text-sm font-bold uppercase tracking-wider text-white transition-colors hover:bg-brand disabled:opacity-40"
          >
            {reintentando && <Loader2 className="size-4 animate-spin" />}
            {reintentando ? 'Reintentando...' : 'Reintentar subida'}
          </button>
          {envioParcial.estadoUrl && (
            <a
              href={envioParcial.estadoUrl}
              className="mt-3 block text-xs font-bold uppercase tracking-wider text-brand-text hover:text-brand"
            >
              Subir los documentos más tarde desde la página de estado
            </a>
          )}
          <p className="mt-3 text-xs text-brand-muted">
            Te enviamos por email un enlace para completar los documentos faltantes cuando puedas.
          </p>
        </div>
      </AutogestionShell>
    )
  }

  if (!cotizacion) return null

  return (
    <AutogestionShell>
      <h1 className="mb-6 text-2xl font-extrabold tracking-[-0.02em] text-heading">
        Solicitud de afiliación
      </h1>
      {borradorRetomado && (
        <div className="mb-6 flex flex-col gap-3 rounded-brand border border-brand-border bg-brand-soft p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-brand-text">
              Retomamos tu solicitud donde la dejaste · {borradorRetomado.progreso}% completada
            </p>
            <p className="mt-0.5 text-xs text-body">Recuperamos tus datos, respuestas y fotos. Podés revisarlos y seguir.</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {confirmarReinicio ? (
              <>
                <span className="text-xs font-medium text-body">¿Borrar todo lo cargado?</span>
                <button
                  type="button"
                  onClick={empezarDeNuevo}
                  className="rounded-brand bg-brand px-3 py-2 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-brand-cta"
                >
                  Sí, borrar
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmarReinicio(false)}
                  className="rounded-brand px-3 py-2 text-xs font-bold uppercase tracking-wider text-brand-muted transition-colors hover:text-heading"
                >
                  Cancelar
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setConfirmarReinicio(true)}
                  className="rounded-brand px-3 py-2 text-xs font-bold uppercase tracking-wider text-brand-muted transition-colors hover:text-heading"
                >
                  Empezar de nuevo
                </button>
                <button
                  type="button"
                  onClick={() => setBorradorRetomado(null)}
                  aria-label="Cerrar aviso"
                  className="rounded-brand p-1.5 text-brand-muted transition-colors hover:text-heading"
                >
                  <X className="h-4 w-4" />
                </button>
              </>
            )}
          </div>
        </div>
      )}

      <div className="mb-8">
        <div className="mb-2 flex items-center justify-between text-xs font-bold uppercase tracking-widest text-brand-muted">
          <h2 ref={stepHeadingRef} tabIndex={-1} className="outline-none">
            {STEP_LABELS[step - 1]}
          </h2>
          <span>
            Paso {step} de {STEP_LABELS.length}
          </span>
        </div>
        <div
          className="h-1.5 w-full overflow-hidden rounded-full bg-surface-1"
          role="progressbar"
          aria-label="Solicitud completada"
          aria-valuenow={progreso}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${progreso}%` }} />
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold">
          <span className="text-brand-muted">Solicitud {progreso}% completada</span>
          <IndicadorGuardado estado={estadoGuardado} />
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2 }}
        >
          {step === 1 && (
            <PasoDatos
              value={datosPersonales}
              onChange={setDatosPersonales}
              descuentoFormaPago={Number(cotizacion?.descuento_medio_pago) || null}
              mostrarErrores={mostrarErrores}
              foco={foco}
            />
          )}
          {step === 2 && (
            <PasoIntegrantes
              docExtraTitular={docExtraTitular}
              dniFrenteTitular={dniFrenteTitular}
              dniDorsoTitular={dniDorsoTitular}
              reciboSueldoTitular={reciboSueldoTitular}
              onChangeTitularDoc={(campo, file) => {
                if (campo === 'dniFrenteTitular') setDniFrenteTitular(file)
                else if (campo === 'dniDorsoTitular') setDniDorsoTitular(file)
                else setReciboSueldoTitular(file)
              }}
              integrantes={integrantes}
              onChangeIntegrantes={setIntegrantes}
              cotizoIndividual={cotizoIndividual}
              mostrarErrores={mostrarErrores}
              foco={foco}
            />
          )}
          {step === 3 && <PasoSalud salud={salud} onChange={setSalud} mostrarErrores={mostrarErrores} foco={foco} />}
          {step === 4 && (
            <PasoResumen
              datosPersonales={datosPersonales}
              integrantes={integrantes}
              planNombre={cotizacion.plan_nombre}
              totalFinal={cotizacion.total_final}
              terminosAceptados={terminosAceptados}
              onChangeTerminos={setTerminosAceptados}
              onRevisar={abrirRevision}
              onVerTerminos={verTerminos}
              abriendoTerminos={abriendoTerminos}
              mostrarErrores={mostrarErrores}
              foco={foco}
            />
          )}
        </motion.div>
      </AnimatePresence>

      {mostrarErrores && faltantes.length > 0 && (
        // En salud los labels nombran preguntas (y pueden delatar un SÍ): no se graban en Clarity.
        <div className="mt-8" data-clarity-mask={step === 3 || undefined}>
          <ResumenFaltantes items={faltantes} onIr={irACampo} />
        </div>
      )}

      <div className="mt-8 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={handlePrev}
          className="flex items-center gap-1.5 rounded-brand px-4 py-3 text-sm font-bold uppercase tracking-widest text-brand-muted transition-colors hover:text-heading"
        >
          <ChevronLeft className="h-4 w-4" />
          {step === 1 ? 'Cotizaciones' : 'Anterior'}
        </button>

        {step < 4 ? (
          <PrimaryButton
            type="button"
            className="w-auto px-8"
            onClick={handleNext}
          >
            Siguiente
            <ChevronRight className="h-4 w-4" />
          </PrimaryButton>
        ) : (
          // Primero se revisan y confirman los datos en el modal; ahí se envía.
          <PrimaryButton
            type="button"
            className="w-auto px-8"
            disabled={enviando}
            onClick={() => {
              if (validarPaso()) abrirRevision()
            }}
          >
            <Send className="h-4 w-4" />
            Revisar y enviar
          </PrimaryButton>
        )}
      </div>

      <RevisionSolicitudModal
        open={revisionAbierta}
        onClose={() => setRevisionAbierta(false)}
        onConfirmar={handleGenerar}
        onEditarPaso={(paso) => {
          setRevisionAbierta(false)
          irAPaso(paso)
        }}
        enviando={enviando}
        plan={{ nombre: cotizacion.plan_nombre, totalFinal: cotizacion.total_final }}
        datosPersonales={datosPersonales}
        docsTitular={{
          dniFrente: dniFrenteTitular,
          dniDorso: dniDorsoTitular,
          extra: docExtraTitular ? { label: docExtraTitular.label, valor: reciboSueldoTitular } : null,
        }}
        integrantes={integrantes}
        salud={salud}
      />
    </AutogestionShell>
  )
}

export default function PolizaPage() {
  return (
    <Suspense fallback={null}>
      <RequireCliente>
        <PolizaContent />
      </RequireCliente>
    </Suspense>
  )
}
