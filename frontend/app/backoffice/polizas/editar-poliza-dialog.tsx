'use client'

import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  AlertTriangle,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileCheck,
  Loader2,
  Pencil,
  RefreshCw,
  Save,
  Trash2,
  Upload,
  User,
  Wallet,
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Field, FieldLabel } from '@/components/ui/field'
import { FieldLabelSmall, SectionCard, SectionHeaderIcon } from '@/components/autogestion/chrome'
import { PasoDatos, faltantesDatos } from '@/components/autogestion/poliza/PasoDatos'
import {
  PasoIntegrantes,
  faltantesIntegrantes,
  type DocExtraTitular,
  type SlotDocumento,
} from '@/components/autogestion/poliza/PasoIntegrantes'
import { PasoSalud, coberturaAPoliza, faltantesSalud } from '@/components/autogestion/poliza/PasoSalud'
import { buildCuestionarioVacio, type CuestionarioMap } from '@/components/autogestion/poliza/preguntasSalud'
import {
  emptyDatosPersonales,
  type DatosPersonales,
  type IntegranteForm,
  type SaludPersona,
} from '@/components/autogestion/poliza/types'
import api from '@/lib/api'
import { API_URL } from '@/lib/config'
import { formatCurrency } from '@/lib/format'
import { MEDIOS_PAGO } from '@/lib/medios-pago'
import { NACIONALIDAD_DEFAULT, normalizarNacionalidad } from '@/lib/nacionalidades'
import { DocumentPreviewDialog } from '../../admin/polizas/document-preview-dialog'
import { ActualizarDocumentoDialog } from './actualizar-documento-dialog'
import { mensajeError, numeroPoliza } from './firma'
import type { Documento, Poliza } from './types'

// Edición de la póliza desde el backoffice, equivalente a EditarPolizaModal de
// Producción: un wizard con los mismos pasos que completó la persona en
// /autogestion/poliza (Datos → Integrantes y documentos → Salud → Resumen),
// reutilizando esos componentes. A diferencia del form del cliente, no bloquea
// el avance por datos faltantes (sólo los señala) y el guardado está en el
// último paso. PUT /:id/actualizar pisa todas las columnas JSON, así que se
// reenvía lo que vino de GET /:id/editar. Los documentos nuevos se suben por
// /poliza-documentos/upload después de guardar (igual que Producción).

type Registro = Record<string, any>
type DocumentoPoliza = Documento & { tipo_documento: string; integrante_index: number | null }
type Pendiente = SlotDocumento & { file: File }

const PASOS = ['Datos', 'Integrantes y documentos', 'Salud', 'Resumen']
// Límite de multer en /poliza-documentos/upload (backend/config/multer.js).
const MAX_BYTES_DOC = 5 * 1024 * 1024

const objeto = (v: unknown): Registro => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Registro) : {})
const texto = (v: unknown) => (v == null ? '' : String(v))
const slotKey = (s: Pick<SlotDocumento, 'tipo' | 'integranteId'>) => `${s.integranteId ?? 'titular'}:${s.tipo}`

// ── BD → estado del form ─────────────────────────────────────────────────────

function datosDesdePoliza(dp: Registro): DatosPersonales {
  // Se conservan las claves que el form no conoce (pólizas cargadas por vendedor).
  const datos: Registro = { ...dp }
  for (const [clave, vacio] of Object.entries(emptyDatosPersonales)) datos[clave] = texto(dp[clave] ?? vacio)
  if (!datos.email && dp.correo) datos.email = texto(dp.correo)
  datos.nacionalidad = normalizarNacionalidad(dp.nacionalidad || NACIONALIDAD_DEFAULT)
  return datos as DatosPersonales
}

const CAMPOS_TEXTO_INTEGRANTE = ['nombre', 'apellido', 'vinculo', 'dni', 'cuil', 'fecha_nacimiento', 'edad', 'sexo', 'email', 'peso', 'altura']

function integranteDesdePoliza(i: Registro, idx: number): IntegranteForm {
  const integrante: Registro = { ...i }
  for (const campo of CAMPOS_TEXTO_INTEGRANTE) integrante[campo] = texto(i[campo])
  return {
    ...integrante,
    id: texto(i.id) || `int-${idx}`,
    nacionalidad: normalizarNacionalidad(i.nacionalidad || NACIONALIDAD_DEFAULT),
    edadCotizada: i.edadCotizada != null && i.edadCotizada !== '' ? texto(i.edadCotizada) : undefined,
    dniFrente: null,
    dniDorso: null,
    reciboSueldo: null,
  } as IntegranteForm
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
    menstruacion: { corresponde: 'si', fecha: '', detalle: '' },
  }
}

/** Personas de la DDJJ en el orden en que se guardan (índice 0 = titular). */
function personasSalud(datos: DatosPersonales, integrantes: IntegranteForm[]) {
  return [
    { id: 'titular', nombre: `${datos.nombre} ${datos.apellido}`.trim() || 'Titular', esMujer: datos.sexo === 'femenino' },
    ...integrantes.map((i) => ({ id: i.id, nombre: `${i.nombre} ${i.apellido}`.trim() || 'Integrante', esMujer: i.sexo === 'femenino' })),
  ]
}

function saludDesdePoliza(declaracion: Registro, datos: DatosPersonales, integrantes: IntegranteForm[]): SaludPersona[] {
  const respuestas = objeto(declaracion.respuestas)
  const coberturas = objeto(declaracion.coberturaAnterior ?? declaracion.cobertura_anterior)
  const adicionales = objeto(declaracion.datos_adicionales)
  const medicacion = objeto(declaracion.medicacion)

  return personasSalud(datos, integrantes).map((p, idx) => {
    const guardado = objeto(respuestas[String(idx)])
    const cuestionario: CuestionarioMap = buildCuestionarioVacio(p.esMujer)
    for (const [preguntaId, item] of Object.entries(guardado)) {
      if (preguntaId === 'ultima_menstruacion' || !item || typeof item !== 'object') continue
      const r = (item as Registro).respuesta
      cuestionario[preguntaId] = {
        respuesta: r === 'si' || r === true ? true : r === 'no' || r === false ? false : null,
        detalle: texto((item as Registro).detalle),
      }
    }
    const menstruacion = objeto(guardado.ultima_menstruacion)
    const cobertura = objeto(coberturas[String(idx)])
    const adicional = objeto(adicionales[String(idx)])
    return {
      ...nuevaSaludPersona(p.id, p.nombre, p.esMujer),
      cuestionario,
      cobertura: texto(cobertura.cobertura),
      coberturaFechaDesde: texto(cobertura.fecha_desde),
      coberturaFechaHasta: texto(cobertura.fecha_hasta),
      coberturaMotivoBaja: texto(cobertura.motivo_baja),
      medicacion: texto(medicacion[String(idx)]),
      datosAdicionales: texto(adicional.declaracion_adicional),
      medicoTratante: texto(adicional.medico_tratante),
      institucionesAnteriores: texto(adicional.instituciones_anteriores),
      menstruacion: {
        corresponde: menstruacion.corresponde === 'no' ? 'no' : 'si',
        fecha: texto(menstruacion.respuesta),
        detalle: texto(menstruacion.detalle),
      },
    }
  })
}

/**
 * Rearma la DDJJ con el titular e integrantes vigentes, conservando por id lo
 * ya cargado (en el paso 2 se pueden agregar o quitar integrantes). Igual que
 * syncSalud de /autogestion/poliza.
 */
function sincronizarSalud(prev: SaludPersona[], datos: DatosPersonales, integrantes: IntegranteForm[]): SaludPersona[] {
  const porId = new Map(prev.map((p) => [p.id, p]))
  return personasSalud(datos, integrantes).map((p) => {
    const existente = porId.get(p.id)
    return existente ? { ...existente, nombre: p.nombre, esMujer: p.esMujer } : nuevaSaludPersona(p.id, p.nombre, p.esMujer)
  })
}

// ── Estado del form → BD (mismo formato que construirForm del cliente) ───────

function saludAPoliza(salud: SaludPersona[]) {
  const respuestas: Registro = {}
  const coberturaAnterior: Registro = {}
  const medicacion: Record<string, string> = {}
  const datosAdicionales: Registro = {}

  salud.forEach((persona, idx) => {
    const cuestionario: Registro = {}
    Object.entries(persona.cuestionario).forEach(([preguntaId, item]) => {
      cuestionario[preguntaId] = { respuesta: item.respuesta === true ? 'si' : 'no', detalle: item.detalle || '' }
    })
    if (persona.esMujer) {
      cuestionario.ultima_menstruacion = {
        corresponde: persona.menstruacion.corresponde,
        respuesta: persona.menstruacion.fecha,
        detalle: persona.menstruacion.detalle,
      }
    }
    respuestas[String(idx)] = cuestionario
    coberturaAnterior[String(idx)] = coberturaAPoliza(persona)
    const medHabitual = persona.cuestionario.medicacion_habitual
    medicacion[String(idx)] = medHabitual?.respuesta === true ? medHabitual.detalle || '' : persona.medicacion
    datosAdicionales[String(idx)] = {
      declaracion_adicional: persona.datosAdicionales,
      medico_tratante: persona.medicoTratante,
      instituciones_anteriores: persona.institucionesAnteriores,
    }
  })

  return { respuestas, coberturaAnterior, medicacion, datosAdicionales }
}

// ── Documento de una ranura (DNI, recibo, constancia) ─────────────────────────

const botonAccion =
  'flex items-center justify-center gap-1 rounded-[6px] border border-line py-1.5 text-[10px] font-bold transition-colors hover:bg-surface-1 disabled:opacity-50'

function DocumentoSlot({
  label,
  existente,
  pendiente,
  onElegir,
  onQuitarPendiente,
  onVer,
  onReemplazar,
  onEliminar,
}: {
  label: string
  existente: DocumentoPoliza | null
  pendiente: File | null
  onElegir: (file: File) => void
  onQuitarPendiente: () => void
  onVer: (doc: DocumentoPoliza) => void
  onReemplazar: (doc: DocumentoPoliza) => void
  onEliminar: (doc: DocumentoPoliza) => Promise<void>
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [confirmando, setConfirmando] = useState(false)
  const [eliminando, setEliminando] = useState(false)

  const input = (
    <input
      ref={inputRef}
      type="file"
      accept="image/*,.pdf"
      className="hidden"
      onChange={(e) => {
        const file = e.target.files?.[0]
        e.target.value = ''
        if (!file) return
        if (file.size > MAX_BYTES_DOC) {
          toast.error('Archivo demasiado grande', { description: 'El máximo es 5 MB.' })
          return
        }
        onElegir(file)
      }}
    />
  )

  return (
    <div>
      <FieldLabelSmall>{label}</FieldLabelSmall>
      {input}
      {pendiente ? (
        <div className="space-y-1.5 rounded-brand border border-amber-300 bg-amber-50 px-2.5 py-2">
          <p className="line-clamp-1 text-xs font-medium text-ink" title={pendiente.name}>
            {pendiente.name}
          </p>
          <p className="text-[10px] font-semibold text-amber-700">
            {existente ? 'Reemplaza al actual al guardar' : 'Se sube al guardar los cambios'}
          </p>
          <div className="grid grid-cols-2 gap-1">
            <button type="button" onClick={() => inputRef.current?.click()} className={`${botonAccion} text-brand-text`}>
              <RefreshCw className="h-3 w-3" /> Cambiar
            </button>
            <button type="button" onClick={onQuitarPendiente} className={`${botonAccion} text-red-600/80`}>
              <Trash2 className="h-3 w-3" /> Quitar
            </button>
          </div>
        </div>
      ) : existente ? (
        <div className="space-y-1.5 rounded-brand border border-brand-border bg-white px-2.5 py-2">
          <p className="flex items-center gap-1.5 text-xs font-medium text-ink" title={existente.nombre_original}>
            <FileCheck className="h-3.5 w-3.5 shrink-0 text-brand" />
            <span className="line-clamp-1">{existente.nombre_original}</span>
          </p>
          <p className="text-[10px] text-brand-muted">
            Subido el {new Date(existente.fecha_subida).toLocaleDateString('es-AR')}
          </p>
          {confirmando ? (
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] font-semibold text-red-600">¿Eliminar?</span>
              <div className="flex gap-1">
                <button
                  type="button"
                  disabled={eliminando}
                  onClick={async () => {
                    setEliminando(true)
                    try {
                      await onEliminar(existente)
                    } finally {
                      setEliminando(false)
                      setConfirmando(false)
                    }
                  }}
                  className="rounded-[6px] bg-red-600 px-2 py-1 text-[10px] font-bold text-white disabled:opacity-50"
                >
                  {eliminando ? <Loader2 className="h-3 w-3 animate-spin" /> : 'Sí'}
                </button>
                <button
                  type="button"
                  disabled={eliminando}
                  onClick={() => setConfirmando(false)}
                  className="rounded-[6px] border border-line px-2 py-1 text-[10px] font-bold text-brand-muted"
                >
                  No
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-1">
              <button type="button" onClick={() => onVer(existente)} className={`${botonAccion} text-brand-text`}>
                <Eye className="h-3 w-3" /> Ver
              </button>
              <button type="button" onClick={() => onReemplazar(existente)} className={`${botonAccion} text-brand-text`}>
                <RefreshCw className="h-3 w-3" /> Cambiar
              </button>
              <button type="button" onClick={() => setConfirmando(true)} className={`${botonAccion} text-red-600/80`}>
                <Trash2 className="h-3 w-3" /> Quitar
              </button>
            </div>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="flex h-24 w-full flex-col items-center justify-center rounded-brand border-2 border-dashed border-line p-3 text-center transition-colors hover:bg-surface-1"
        >
          <Upload className="mb-1 h-5 w-5 text-brand-muted" />
          <span className="text-xs font-medium text-body">Sin cargar · Subir foto o PDF</span>
        </button>
      )}
    </div>
  )
}

// Meses editables de la póliza (datos_personales, YYYY-MM). El PDF los usa en
// Mes de ingreso / Vigencia y en Próximo período a ABONAR (backend/utils/polizaPeriodos.js).
const PERIODOS = [
  { campo: 'mes_ingreso', label: 'Mes de ingreso' },
  { campo: 'proximo_periodo_abonar', label: 'Próximo período a abonar' },
] as const
const mesDe = (v: unknown) => texto(v).match(/^\d{4}-\d{2}/)?.[0] ?? ''

function Fila({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line py-2 text-sm last:border-0">
      <span className="text-brand-muted">{label}</span>
      <span className="text-right font-medium text-ink">{value || '—'}</span>
    </div>
  )
}

// ── Diálogo ──────────────────────────────────────────────────────────────────

export function EditarPolizaDialog({
  open,
  onOpenChange,
  poliza,
  onGuardada,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  poliza: Poliza | null
  onGuardada: () => void
}) {
  const [cargando, setCargando] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [original, setOriginal] = useState<Registro | null>(null)
  const [step, setStep] = useState(1)
  const [marcarFaltantes, setMarcarFaltantes] = useState(false)

  const [datos, setDatos] = useState<DatosPersonales>(emptyDatosPersonales)
  const [integrantes, setIntegrantes] = useState<IntegranteForm[]>([])
  const [salud, setSalud] = useState<SaludPersona[]>([])
  const [observaciones, setObservaciones] = useState('')
  const [motivo, setMotivo] = useState('')

  const [documentos, setDocumentos] = useState<DocumentoPoliza[]>([])
  const [pendientes, setPendientes] = useState<Record<string, Pendiente>>({})
  const [reemplazarDoc, setReemplazarDoc] = useState<DocumentoPoliza | null>(null)
  const [preview, setPreview] = useState<{ url: string; mime: string | null; nombre: string } | null>(null)

  const scrollRef = useRef<HTMLDivElement>(null)

  const cargarDocumentos = async (polizaId: number) => {
    try {
      const { data } = await api.get(`${API_URL}/backoffice/polizas/${polizaId}/documentos`)
      const agrupados: Record<string, DocumentoPoliza[]> = data?.documentos ?? {}
      setDocumentos(Object.entries(agrupados).flatMap(([tipo, docs]) => docs.map((d) => ({ ...d, tipo_documento: tipo }))))
    } catch {
      setDocumentos([])
    }
  }

  useEffect(() => {
    if (!open || !poliza) return
    let cancelado = false
    setCargando(true)
    setOriginal(null)
    setStep(1)
    setMarcarFaltantes(false)
    setPendientes({})
    setMotivo('')
    cargarDocumentos(poliza.id)
    api
      .get(`${API_URL}/backoffice/polizas/${poliza.id}/editar`)
      .then(({ data }) => {
        if (cancelado) return
        const p: Registro = data?.data ?? {}
        const datosCargados = datosDesdePoliza(objeto(p.datos_personales))
        const integrantesCargados = (Array.isArray(p.integrantes) ? p.integrantes : []).map(integranteDesdePoliza)
        setOriginal(p)
        setDatos(datosCargados)
        setIntegrantes(integrantesCargados)
        setSalud(saludDesdePoliza(objeto(p.declaracion_salud), datosCargados, integrantesCargados))
        setObservaciones(p.observaciones ?? '')
      })
      .catch(async (err) => {
        if (cancelado) return
        toast.error('No se pudo cargar la póliza', { description: await mensajeError(err, 'Intentá de nuevo.') })
        onOpenChange(false)
      })
      .finally(() => !cancelado && setCargando(false))
    return () => {
      cancelado = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, poliza?.id])

  // Libera la vista previa al cerrarla o al desmontar.
  useEffect(() => {
    if (!preview) return
    return () => window.URL.revokeObjectURL(preview.url)
  }, [preview])

  const docExtraTitular: DocExtraTitular | null =
    datos.tipo_afiliacion === '2'
      ? { tipo: 'recibo_sueldo', label: 'Recibo de sueldo' }
      : datos.tipo_afiliacion === '3'
        ? { tipo: 'constancia_afip', label: 'Constancia de AFIP' }
        : null

  const detallesCotizacion: Registro[] = Array.isArray(original?.cotizacion?.detalles) ? original.cotizacion.detalles : []
  // Igual que el form: cotización individual = sin familiares. Si igual hay
  // integrantes cargados, se muestran para poder corregirlos.
  const cotizoIndividual =
    integrantes.length === 0 &&
    detallesCotizacion.length > 0 &&
    detallesCotizacion.every((d) => texto(d.vinculo).toLowerCase() === 'titular')

  const faltantesPorPaso = [faltantesDatos(datos, true), faltantesIntegrantes(integrantes, true), faltantesSalud(salud)]

  const irAPaso = (n: number) => {
    // Al llegar a salud se rearma la DDJJ con los integrantes vigentes.
    if (n >= 3 && step < 3) setSalud((prev) => sincronizarSalud(prev, datos, integrantes))
    setStep(n)
    scrollRef.current?.scrollTo({ top: 0 })
  }

  // ── Documentos ──
  const documentoDe = (slot: SlotDocumento) =>
    documentos.find(
      (d) => d.tipo_documento === slot.tipo && (d.integrante_index ?? null) === slot.integranteIndex,
    ) ?? null

  const verDocumento = async (doc: DocumentoPoliza) => {
    try {
      const response = await api.get(`${API_URL}/backoffice/polizas/documentos/${doc.id}/preview`, { responseType: 'blob' })
      const url = window.URL.createObjectURL(new Blob([response.data], { type: doc.tipo_mime }))
      setPreview({ url, mime: doc.tipo_mime, nombre: doc.nombre_original })
    } catch (err) {
      toast.error('No se pudo previsualizar el documento', { description: await mensajeError(err, 'Intentá de nuevo.') })
    }
  }

  const eliminarDocumento = async (doc: DocumentoPoliza) => {
    try {
      await api.delete(`${API_URL}/backoffice/polizas/documentos/${doc.id}`)
      toast.success('Documento eliminado')
      if (poliza) await cargarDocumentos(poliza.id)
    } catch (err) {
      toast.error('No se pudo eliminar el documento', { description: await mensajeError(err, 'Intentá de nuevo.') })
    }
  }

  const renderDocumento = (slot: SlotDocumento) => {
    const key = slotKey(slot)
    return (
      <DocumentoSlot
        key={key}
        label={slot.label}
        existente={documentoDe(slot)}
        pendiente={pendientes[key]?.file ?? null}
        onElegir={(file) => setPendientes((prev) => ({ ...prev, [key]: { ...slot, file } }))}
        onQuitarPendiente={() =>
          setPendientes((prev) => {
            const { [key]: _, ...resto } = prev
            return resto
          })
        }
        onVer={verDocumento}
        onReemplazar={setReemplazarDoc}
        onEliminar={eliminarDocumento}
      />
    )
  }

  /** Sube los documentos elegidos; el índice del integrante se resuelve por id al subir. */
  const subirPendientes = async (polizaId: number) => {
    const errores: string[] = []
    let subidos = 0
    for (const p of Object.values(pendientes)) {
      const integranteIndex = p.integranteId === null ? null : integrantes.findIndex((i) => i.id === p.integranteId)
      if (integranteIndex === -1) continue // se quitó al integrante
      const persona =
        integranteIndex === null
          ? 'titular'
          : `${integrantes[integranteIndex].nombre} ${integrantes[integranteIndex].apellido}`.trim() || `integrante ${integranteIndex + 1}`
      try {
        const fd = new FormData()
        fd.append('documento', p.file)
        fd.append('poliza_id', String(polizaId))
        fd.append('tipo_documento', p.tipo)
        if (integranteIndex !== null) fd.append('integrante_index', String(integranteIndex))
        await api.post(`${API_URL}/poliza-documentos/upload`, fd, { timeout: 60000 })
        subidos++
      } catch (err) {
        errores.push(`${p.label} (${persona}): ${await mensajeError(err, 'error al subir')}`)
      }
    }
    return { subidos, errores }
  }

  // ── Guardar ──
  const guardar = async () => {
    if (!poliza || !original) return
    setGuardando(true)
    try {
      const saludFinal = sincronizarSalud(salud, datos, integrantes)
      const { respuestas, coberturaAnterior, medicacion, datosAdicionales } = saludAPoliza(saludFinal)

      // GET /editar agrega copias normalizadas que no se deben persistir.
      const { respuestas_por_integrante, respuestas_titular, ...declaracionPrevia } = objeto(original.declaracion_salud)
      void respuestas_por_integrante
      void respuestas_titular
      // El backend copia peso/altura de datos_fisicos a los datos personales:
      // se alinean con lo editado para no pisarlo.
      const declaracion = {
        ...declaracionPrevia,
        respuestas,
        medicacion,
        coberturaAnterior,
        cobertura_anterior: coberturaAnterior,
        datos_adicionales: datosAdicionales,
        datos_fisicos: {
          ...objeto(declaracionPrevia.datos_fisicos),
          titular_peso: datos.peso,
          titular_altura: datos.altura,
          integrantes: integrantes.map((i) => ({ peso: i.peso, altura: i.altura })),
        },
      }

      let datosComerciales = objeto(original.datos_comerciales)
      if (datosComerciales.respuestas) {
        datosComerciales = { ...datosComerciales, respuestas, medicacion, coberturaAnterior, datosAdicionales }
      }

      // Si la póliza guardaba "correo", se mantiene igual al email (el backend
      // lo prioriza al actualizar el prospecto).
      const datosPersonales = 'correo' in objeto(original.datos_personales) ? { ...datos, correo: datos.email } : datos

      const { data } = await api.put(`${API_URL}/backoffice/polizas/${poliza.id}/actualizar`, {
        datos_personales: datosPersonales,
        integrantes: integrantes.map(({ dniFrente, dniDorso, reciboSueldo, ...resto }) => resto),
        documentos_titular: original.documentos_titular,
        documentos_integrantes: original.documentos_integrantes,
        referencias: original.referencias,
        declaracion_salud: declaracion,
        cobertura_anterior: coberturaAnterior,
        datos_adicionales: datosAdicionales,
        informacion_afiliado: original.informacion_afiliado,
        informacion_facturacion: original.informacion_facturacion,
        solicitud_afiliacion: original.solicitud_afiliacion,
        datos_comerciales: datosComerciales,
        observaciones,
        terminos_aceptados: original.terminos_aceptados,
        motivo: motivo.trim() || 'Póliza editada por Back Office',
      })
      if (data?.success === false) throw new Error(data?.message)

      const { subidos, errores } = await subirPendientes(poliza.id)
      onGuardada()

      if (errores.length > 0) {
        // Los datos sí se guardaron: se avisa qué documentos quedaron sin subir.
        toast.warning('Cambios guardados, pero faltan documentos', {
          description: `${subidos > 0 ? `Subidos: ${subidos}. ` : ''}No se pudieron subir: ${errores.join(' · ')}`,
          duration: 10000,
        })
        setPendientes({})
        await cargarDocumentos(poliza.id)
        return
      }

      toast.success('Póliza actualizada', {
        description: `Se guardaron los cambios de ${numeroPoliza(poliza)}${subidos > 0 ? ` y ${subidos} documento(s)` : ''}.`,
      })
      onOpenChange(false)
    } catch (err) {
      toast.error('No se pudieron guardar los cambios', { description: await mensajeError(err, 'Intentá de nuevo.') })
    } finally {
      setGuardando(false)
    }
  }

  const listo = !cargando && !!original
  const faltantesPaso = step <= 3 ? faltantesPorPaso[step - 1] : []
  const totalFaltantes = faltantesPorPaso.reduce((n, f) => n + f.length, 0)
  const formaPago = MEDIOS_PAGO.find((m) => m.value === datos.forma_pago)?.label || datos.forma_pago
  const cantidadPendientes = Object.keys(pendientes).length

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(next, details) => {
          if (guardando) return
          // Las sugerencias de Google Places viven fuera del diálogo: elegir una
          // no es un clic afuera.
          const target = details?.event?.target as Element | null | undefined
          if (!next && target?.closest?.('.pac-container')) return
          onOpenChange(next)
        }}
      >
        <DialogContent className="flex max-h-[95vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl">
          <DialogHeader className="border-b px-6 pb-4 pt-5">
            <DialogTitle className="flex items-center gap-2">
              <Pencil className="size-4" /> Editar póliza {poliza && numeroPoliza(poliza)}
            </DialogTitle>
            <DialogDescription>
              Paso {step} de {PASOS.length}: {PASOS[step - 1]}
            </DialogDescription>
            <div
              className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-valuenow={step}
              aria-valuemin={1}
              aria-valuemax={PASOS.length}
            >
              <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${(step / PASOS.length) * 100}%` }} />
            </div>
            <nav className="mt-2 flex flex-wrap gap-1.5" aria-label="Pasos">
              {PASOS.map((label, i) => (
                <button
                  key={label}
                  type="button"
                  disabled={!listo || guardando}
                  onClick={() => irAPaso(i + 1)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors disabled:opacity-50 ${
                    step === i + 1 ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-muted'
                  }`}
                >
                  {i + 1}. {label}
                  {i < 3 && faltantesPorPaso[i].length > 0 && listo && (
                    <span className="ml-1.5 inline-block size-1.5 rounded-full bg-amber-500 align-middle" />
                  )}
                </button>
              ))}
            </nav>
          </DialogHeader>

          <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto bg-surface-1 px-4 py-5 sm:px-6">
            {!listo ? (
              <div className="flex h-60 flex-col items-center justify-center gap-3">
                <Loader2 className="size-6 animate-spin text-primary" />
                <p className="text-sm text-muted-foreground">Cargando datos de la póliza...</p>
              </div>
            ) : (
              <div className="space-y-4">
                {faltantesPaso.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    <span className="flex items-center gap-1.5">
                      <AlertTriangle className="size-3.5" />
                      {faltantesPaso.length === 1
                        ? 'Hay 1 dato obligatorio incompleto en este paso.'
                        : `Hay ${faltantesPaso.length} datos obligatorios incompletos en este paso.`}{' '}
                      No impide guardar.
                    </span>
                    <button type="button" className="font-semibold underline" onClick={() => setMarcarFaltantes((m) => !m)}>
                      {marcarFaltantes ? 'Ocultar marcas' : 'Marcar cuáles'}
                    </button>
                  </div>
                )}

                {step === 1 && <PasoDatos value={datos} onChange={setDatos} mostrarErrores={marcarFaltantes} fechaNacLibre />}
                {step === 2 && (
                  <PasoIntegrantes
                    docExtraTitular={docExtraTitular}
                    dniFrenteTitular={null}
                    dniDorsoTitular={null}
                    reciboSueldoTitular={null}
                    onChangeTitularDoc={() => {}}
                    integrantes={integrantes}
                    onChangeIntegrantes={setIntegrantes}
                    cotizoIndividual={cotizoIndividual}
                    mostrarErrores={marcarFaltantes}
                    renderDocumento={renderDocumento}
                    fechaNacLibre
                  />
                )}
                {step === 3 && <PasoSalud key={poliza?.id} salud={salud} onChange={setSalud} mostrarErrores={marcarFaltantes} />}
                {step === 4 && (
                  <div className="space-y-5">
                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                      <SectionCard className="!space-y-3 !p-5">
                        <SectionHeaderIcon icon={<Wallet className="h-4 w-4" />} title="Plan" />
                        <div>
                          <Fila label="Plan" value={texto(original.plan?.nombre ?? poliza?.plan_nombre)} />
                          <Fila
                            label="Total mensual"
                            value={
                              original.cotizacion?.total_final != null ? formatCurrency(Number(original.cotizacion.total_final)) : ''
                            }
                          />
                          <Fila label="Forma de pago" value={formaPago} />
                        </div>
                      </SectionCard>
                      <SectionCard className="!space-y-3 !p-5">
                        <SectionHeaderIcon icon={<User className="h-4 w-4" />} title="Titular" />
                        <div>
                          <Fila label="Nombre" value={`${datos.nombre} ${datos.apellido}`.trim()} />
                          <Fila label="DNI" value={datos.dni} />
                          <Fila label="Integrantes del grupo familiar" value={String(integrantes.length + 1)} />
                          <Fila label="Documentos cargados" value={String(documentos.length)} />
                        </div>
                      </SectionCard>
                    </div>

                    {(totalFaltantes > 0 || cantidadPendientes > 0) && (
                      <div className="space-y-1.5 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-800">
                        {faltantesPorPaso.map(
                          (f, i) =>
                            f.length > 0 && (
                              <p key={PASOS[i]} className="flex items-center justify-between gap-2">
                                <span>
                                  {PASOS[i]}: {f.length} dato{f.length === 1 ? '' : 's'} obligatorio{f.length === 1 ? '' : 's'} incompleto
                                  {f.length === 1 ? '' : 's'} (ej.: {f[0].label})
                                </span>
                                <button type="button" className="shrink-0 font-semibold underline" onClick={() => irAPaso(i + 1)}>
                                  Ir al paso
                                </button>
                              </p>
                            ),
                        )}
                        {cantidadPendientes > 0 && (
                          <p>
                            {cantidadPendientes} documento{cantidadPendientes === 1 ? '' : 's'} nuevo
                            {cantidadPendientes === 1 ? '' : 's'} se sube{cantidadPendientes === 1 ? '' : 'n'} al guardar.
                          </p>
                        )}
                      </div>
                    )}

                    <SectionCard className="!space-y-3 !p-5">
                      <SectionHeaderIcon icon={<Calendar className="h-4 w-4" />} title="Períodos" />
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        {PERIODOS.map(({ campo, label }) => (
                          <Field key={campo}>
                            <FieldLabel>{label}</FieldLabel>
                            <Input
                              type="month"
                              value={mesDe((datos as Registro)[campo])}
                              onChange={(e) => setDatos({ ...datos, [campo]: e.target.value })}
                              className="bg-white"
                            />
                          </Field>
                        ))}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Vacío = automático: el mes de vigencia según la fecha de solicitud (día 1-13 ese mes, 14-31 el siguiente).
                      </p>
                    </SectionCard>

                    <SectionCard className="!space-y-4 !p-5">
                      <Field>
                        <FieldLabel>Observaciones de la póliza</FieldLabel>
                        <Textarea rows={4} value={observaciones} onChange={(e) => setObservaciones(e.target.value)} className="bg-white" />
                      </Field>
                      <Field>
                        <FieldLabel>Motivo de la edición (opcional)</FieldLabel>
                        <Input
                          value={motivo}
                          onChange={(e) => setMotivo(e.target.value)}
                          placeholder="Ej: corrección de domicilio pedida por el cliente"
                          className="bg-white"
                        />
                        <p className="text-xs text-muted-foreground">Los cambios en los datos personales quedan en el historial.</p>
                      </Field>
                    </SectionCard>
                  </div>
                )}
              </div>
            )}
          </div>

          <DialogFooter className="flex-row items-center justify-between border-t px-6 py-4 sm:justify-between">
            <Button variant="outline" onClick={() => onOpenChange(false)} disabled={guardando}>
              Cancelar
            </Button>
            <div className="flex gap-2">
              {step > 1 && (
                <Button variant="outline" onClick={() => irAPaso(step - 1)} disabled={guardando || !listo}>
                  <ChevronLeft /> Anterior
                </Button>
              )}
              {step < PASOS.length ? (
                <Button onClick={() => irAPaso(step + 1)} disabled={!listo}>
                  Siguiente <ChevronRight />
                </Button>
              ) : (
                <Button onClick={guardar} disabled={guardando || !listo}>
                  {guardando ? <Loader2 className="animate-spin" /> : <Save />}
                  {guardando ? 'Guardando...' : 'Guardar cambios'}
                </Button>
              )}
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ActualizarDocumentoDialog
        open={!!reemplazarDoc}
        onOpenChange={(o) => !o && setReemplazarDoc(null)}
        documento={reemplazarDoc}
        onActualizado={() => poliza && cargarDocumentos(poliza.id)}
      />

      <DocumentPreviewDialog
        open={!!preview}
        onOpenChange={(o) => !o && setPreview(null)}
        url={preview?.url ?? null}
        mime={preview?.mime ?? null}
        name={preview?.nombre ?? 'Documento'}
      />
    </>
  )
}
