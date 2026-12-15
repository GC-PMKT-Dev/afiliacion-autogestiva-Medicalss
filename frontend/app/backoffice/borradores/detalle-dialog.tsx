'use client'

import { useState } from 'react'
import { Check, ClipboardCheck, Download, Eye, FileText, HeartPulse, Loader2, Minus, User, User2, Users, Wallet } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { ProgressBar } from '@/components/backoffice/progress-bar'
import {
  Dato,
  Datos,
  SaludPersonaResumen,
  Subtitulo,
  conUnidad,
  fechaAR,
  labelDe,
} from '@/components/autogestion/poliza/RevisionSolicitud'
import { ESTADO_CIVIL_OPTS, SEXO_OPTS, TIPO_AFILIACION_LABELS } from '@/components/autogestion/poliza/PasoDatos'
import { VINCULO_OPTS } from '@/components/autogestion/poliza/PasoIntegrantes'
import { buildCuestionarioVacio } from '@/components/autogestion/poliza/preguntasSalud'
import type { DatosPersonales, IntegranteForm, SaludPersona } from '@/components/autogestion/poliza/types'
import api from '@/lib/api'
import { API_URL } from '@/lib/config'
import { formatCurrency } from '@/lib/format'
import { MEDIOS_PAGO } from '@/lib/medios-pago'
import { PASO_LABEL, SECCION_LABEL, type BorradorDetalle, type BorradorDocumento } from './types'
import { DocumentPreviewDialog } from '../../admin/polizas/document-preview-dialog'

// Detalle de una solicitud de autogestión en curso: lo que la persona completó,
// paso por paso (mismos pasos que el form y que «Editar póliza»), en lectura.
// `datos` es el estado del form tal como lo guarda el borrador
// (datosPersonales, integrantes sin archivos, salud, terminosAceptados).

type Pestana = 'avance' | 'datos' | 'integrantes' | 'salud' | 'confirmacion'

const PESTANAS: { id: Pestana; label: string; paso?: number; seccion?: string }[] = [
  { id: 'avance', label: 'Avance' },
  { id: 'datos', label: '1. Datos', paso: 1, seccion: 'datos' },
  { id: 'integrantes', label: '2. Integrantes y documentos', paso: 2, seccion: 'integrantes' },
  { id: 'salud', label: '3. Salud', paso: 3, seccion: 'salud' },
  { id: 'confirmacion', label: '4. Confirmación', paso: 4, seccion: 'confirmacion' },
]

const TIPO_DOC_LABEL: Record<string, string> = {
  dni_frente: 'DNI (frente)',
  dni_dorso: 'DNI (dorso)',
  recibo_sueldo: 'Recibo de sueldo',
  constancia_afip: 'Constancia de AFIP',
}

function formatFileSize(bytes: number) {
  if (!bytes) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`
}

function formatFecha(fecha: string | null) {
  if (!fecha) return '—'
  return new Date(fecha).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' })
}

function Bloque({
  icon,
  titulo,
  subtitulo,
  children,
}: {
  icon: React.ReactNode
  titulo: string
  subtitulo?: string
  children: React.ReactNode
}) {
  return (
    <section className="rounded-brand-lg border border-line bg-white p-5 shadow-sm">
      <header className="mb-4 flex items-center gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-brand text-white">{icon}</div>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold tracking-tight text-heading">{titulo}</h3>
          {subtitulo && <p className="text-xs text-brand-muted">{subtitulo}</p>}
        </div>
      </header>
      {children}
    </section>
  )
}

function Vacio({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-brand-lg border border-dashed border-line bg-white px-4 py-10 text-center text-sm text-brand-muted">
      {children}
    </p>
  )
}

function ResumenTitular({ d }: { d: DatosPersonales }) {
  const desconoce = (campo: keyof DatosPersonales) => (d.fiscal_desconoce || '').split(',').includes(campo)
  const fiscal = (campo: keyof DatosPersonales) => (desconoce(campo) ? 'No lo sé' : d[campo])
  const obraSocial = desconoce('obra_social')
    ? 'No lo sé'
    : d.obra_social === 'Otra'
      ? fiscal('obra_social_otra') || 'Otra'
      : d.obra_social
  const domicilio = [`${d.direccion ?? ''} ${d.numero ?? ''}`.trim(), d.piso && `Piso ${d.piso}`, d.dpto && `Depto ${d.dpto}`]
    .filter(Boolean)
    .join(', ')

  return (
    <>
      <Subtitulo>Datos personales</Subtitulo>
      <Datos>
        <Dato label="Nombre y apellido" value={`${d.nombre ?? ''} ${d.apellido ?? ''}`.trim()} />
        <Dato label="DNI" value={d.dni} />
        <Dato label="CUIL" value={d.cuil} />
        <Dato label="Fecha de nacimiento" value={fechaAR(d.fecha_nacimiento)} />
        <Dato label="Edad" value={conUnidad(d.edad, 'años')} />
        <Dato label="Sexo" value={labelDe(SEXO_OPTS, d.sexo)} />
        <Dato label="Estado civil" value={labelDe(ESTADO_CIVIL_OPTS, d.estado_civil)} />
        <Dato label="Nacionalidad" value={d.nacionalidad} />
        <Dato label="Email" value={d.email} />
        <Dato label="Teléfono" value={d.telefono} />
      </Datos>

      <Subtitulo>Datos físicos</Subtitulo>
      <Datos>
        <Dato label="Peso" value={conUnidad(d.peso, 'kg')} />
        <Dato label="Altura" value={conUnidad(d.altura, 'cm')} />
      </Datos>

      <Subtitulo>Domicilio</Subtitulo>
      <Datos>
        <Dato label="Dirección" value={domicilio} />
        <Dato label="Código postal" value={d.cod_postal} />
        <Dato label="Localidad" value={d.localidad} />
      </Datos>

      <Subtitulo>Información fiscal y de pago</Subtitulo>
      <Datos>
        <Dato label="Tipo de afiliación" value={TIPO_AFILIACION_LABELS[d.tipo_afiliacion] ?? d.tipo_afiliacion} />
        <Dato label="Forma de pago" value={MEDIOS_PAGO.find((m) => m.value === d.forma_pago)?.label ?? d.forma_pago} />
        {d.tipo_afiliacion !== '1' && <Dato label="Obra social anterior" value={obraSocial} />}
        {d.tipo_afiliacion === '2' && (
          <>
            <Dato label="Razón social del empleador" value={fiscal('empresa_razon_social')} />
            <Dato label="CUIT del empleador" value={fiscal('empresa_cuit')} />
            <Dato label="Dirección del empleador" value={fiscal('empresa_direccion')} />
            <Dato label="Código postal del empleador" value={fiscal('empresa_codigo_postal')} />
            <Dato label="Localidad del empleador" value={fiscal('empresa_localidad')} />
            <Dato label="Teléfono del empleador" value={fiscal('empresa_telefono')} />
          </>
        )}
      </Datos>
    </>
  )
}

/** Documentos esperados de una persona, con el cargado (si hay) y sus acciones. */
function DocumentosPersona({
  slots,
  documentos,
  onVer,
  onDescargar,
}: {
  slots: { slot: string; label: string }[]
  documentos: BorradorDocumento[]
  onVer: (doc: BorradorDocumento) => void
  onDescargar: (doc: BorradorDocumento) => void
}) {
  return (
    <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {slots.map(({ slot, label }) => {
        const doc = documentos.find((d) => d.slot === slot)
        return (
          <li
            key={slot}
            className={`flex min-w-0 items-center justify-between gap-2 rounded-brand border px-3 py-2 text-xs ${
              doc ? 'border-brand-border bg-brand-soft text-brand-text' : 'border-line bg-surface-1 text-brand-muted'
            }`}
          >
            <span className="flex min-w-0 items-center gap-2">
              {doc ? <Check className="h-3.5 w-3.5 shrink-0" /> : <Minus className="h-3.5 w-3.5 shrink-0" />}
              <span className="shrink-0 font-semibold">{label}</span>
              <span className="truncate" title={doc?.nombre_original}>
                {doc ? `· ${doc.nombre_original} (${formatFileSize(doc.tamano_bytes)})` : '· No adjuntado'}
              </span>
            </span>
            {doc && (
              <span className="flex shrink-0 gap-1">
                <button type="button" title="Ver" onClick={() => onVer(doc)} className="rounded p-1 hover:bg-white">
                  <Eye className="h-3.5 w-3.5" />
                </button>
                <button type="button" title="Descargar" onClick={() => onDescargar(doc)} className="rounded p-1 hover:bg-white">
                  <Download className="h-3.5 w-3.5" />
                </button>
              </span>
            )}
          </li>
        )
      })}
    </ul>
  )
}

export function BorradorDetalleDialog({
  open,
  onOpenChange,
  loading,
  borrador,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  loading: boolean
  borrador: BorradorDetalle | null
}) {
  const [pestana, setPestana] = useState<Pestana>('avance')
  const [previewOpen, setPreviewOpen] = useState(false)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [previewMime, setPreviewMime] = useState<string | null>(null)
  const [previewNombre, setPreviewNombre] = useState('Documento')

  const handlePreview = async (doc: BorradorDocumento) => {
    if (!borrador) return
    try {
      const response = await api.get(`${API_URL}/backoffice/borradores/${borrador.id}/documentos/${doc.id}`, {
        responseType: 'blob',
      })
      setPreviewUrl(window.URL.createObjectURL(new Blob([response.data])))
      setPreviewMime(doc.tipo_mime)
      setPreviewNombre(doc.nombre_original)
      setPreviewOpen(true)
    } catch {
      // El toast global ya avisa errores 401/403; para el resto alcanza con no abrir el preview.
    }
  }

  const handleDescargar = async (doc: BorradorDocumento) => {
    if (!borrador) return
    const response = await api.get(`${API_URL}/backoffice/borradores/${borrador.id}/documentos/${doc.id}`, {
      responseType: 'blob',
    })
    const url = window.URL.createObjectURL(new Blob([response.data]))
    const a = document.createElement('a')
    a.href = url
    a.download = doc.nombre_original
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    window.URL.revokeObjectURL(url)
  }

  const datos: Partial<DatosPersonales> = borrador?.datos?.datosPersonales ?? {}
  const tieneDatos = Object.keys(datos).length > 0
  const integrantes: IntegranteForm[] = Array.isArray(borrador?.datos?.integrantes) ? borrador.datos.integrantes : []
  // Borradores viejos pueden no traer todas las claves de la DDJJ.
  const salud: SaludPersona[] = (Array.isArray(borrador?.datos?.salud) ? borrador.datos.salud : []).map((p: any) => ({
    ...p,
    nombre: p.nombre || 'Sin nombre',
    cuestionario: p.cuestionario ?? buildCuestionarioVacio(!!p.esMujer),
    menstruacion: p.menstruacion ?? { corresponde: 'si', fecha: '', detalle: '' },
  }))
  const documentos = borrador?.documentos ?? []
  const terminosAceptados = Boolean(borrador?.datos?.terminosAceptados ?? borrador?.terminos_aceptados)

  const slotsTitular = [
    { slot: 'titular:dni_frente', label: TIPO_DOC_LABEL.dni_frente },
    { slot: 'titular:dni_dorso', label: TIPO_DOC_LABEL.dni_dorso },
    ...(datos.tipo_afiliacion === '2'
      ? [{ slot: 'titular:recibo_sueldo', label: TIPO_DOC_LABEL.recibo_sueldo }]
      : datos.tipo_afiliacion === '3'
        ? [{ slot: 'titular:recibo_sueldo', label: TIPO_DOC_LABEL.constancia_afip }]
        : []),
  ]
  const slotsIntegrante = (i: IntegranteForm) => [
    { slot: `int:${i.id}:dni_frente`, label: TIPO_DOC_LABEL.dni_frente },
    { slot: `int:${i.id}:dni_dorso`, label: TIPO_DOC_LABEL.dni_dorso },
    ...(i.vinculo === 'pareja/conyuge' ? [{ slot: `int:${i.id}:recibo_sueldo`, label: TIPO_DOC_LABEL.recibo_sueldo }] : []),
  ]
  const rolSalud = (p: SaludPersona) => {
    if (p.id === 'titular') return 'Titular'
    const integrante = integrantes.find((i) => i.id === p.id)
    return integrante ? labelDe(VINCULO_OPTS, integrante.vinculo) : 'Integrante'
  }

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!next) setPestana('avance')
          onOpenChange(next)
        }}
      >
        <DialogContent className="flex max-h-[92vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl">
          <DialogHeader className="border-b px-6 pb-3 pt-5">
            <DialogTitle className="flex items-center gap-2">
              <User2 className="size-4" /> Solicitud en curso
              {borrador && (
                <Badge>
                  {borrador.cliente.nombre} {borrador.cliente.apellido}
                </Badge>
              )}
            </DialogTitle>
            {borrador && (
              <DialogDescription>
                {borrador.progreso}% completada · quedó en {borrador.paso ? PASO_LABEL[borrador.paso] : '—'} · última actividad{' '}
                {formatFecha(borrador.updated_at)}
              </DialogDescription>
            )}
            <nav className="mt-2 flex flex-wrap gap-1.5" aria-label="Pasos de la solicitud">
              {PESTANAS.map((p) => {
                const pct = p.seccion ? borrador?.progreso_detalle?.[p.seccion as keyof typeof borrador.progreso_detalle]?.porcentaje : undefined
                const actual = !!p.paso && borrador?.paso === p.paso
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={!borrador || loading}
                    onClick={() => setPestana(p.id)}
                    className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors disabled:opacity-50 ${
                      pestana === p.id ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-muted'
                    }`}
                  >
                    {p.label}
                    {pct != null && <span className="opacity-80">{pct}%</span>}
                    {actual && <span className="size-1.5 rounded-full bg-amber-500" title="Paso donde quedó" />}
                  </button>
                )
              })}
            </nav>
          </DialogHeader>

          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
            {loading || !borrador ? (
              <div className="flex justify-center py-10">
                <Loader2 className="size-6 animate-spin text-primary" />
              </div>
            ) : pestana === 'avance' ? (
              <div className="space-y-4">
                <Card>
                  <CardHeader className="py-2.5">
                    <h4 className="text-sm font-semibold">Avance general</h4>
                  </CardHeader>
                  <CardContent className="space-y-2.5 pb-4">
                    <ProgressBar value={borrador.progreso} />
                    <div className="text-xs text-muted-foreground">
                      Paso actual: <strong>{borrador.paso ? PASO_LABEL[borrador.paso] : '—'}</strong> · Última actividad:{' '}
                      {formatFecha(borrador.updated_at)} ({borrador.dias_inactivo}d)
                    </div>
                    {borrador.progreso_detalle && (
                      <div className="grid gap-2 pt-1 sm:grid-cols-2">
                        {Object.entries(borrador.progreso_detalle).map(([key, seccion]) => (
                          <div key={key} className="space-y-1">
                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                              <span>{SECCION_LABEL[key] ?? key}</span>
                              <span>
                                {seccion.hechos}/{seccion.total}
                              </span>
                            </div>
                            <ProgressBar value={seccion.porcentaje} />
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="py-2.5">
                    <h4 className="text-sm font-semibold">Cuenta del cliente</h4>
                  </CardHeader>
                  <CardContent className="grid gap-2 pb-4 text-sm sm:grid-cols-2">
                    <div>
                      <strong>Nombre:</strong> {borrador.cliente.nombre} {borrador.cliente.apellido}
                    </div>
                    <div>
                      <strong>DNI:</strong> {borrador.cliente.dni || '—'}
                    </div>
                    <div>
                      <strong>Email:</strong> {borrador.cliente.correo || '—'}
                    </div>
                    <div>
                      <strong>Teléfono:</strong> {borrador.cliente.telefono || '—'}
                    </div>
                    <div>
                      <strong>Localidad:</strong> {borrador.cliente.localidad || '—'}
                    </div>
                    <div>
                      <strong>Último acceso:</strong> {formatFecha(borrador.cliente.ultimo_acceso_at)}
                    </div>
                  </CardContent>
                </Card>
              </div>
            ) : (
              // Pasos del form: mismos bloques de lectura que ve la persona al revisar su solicitud.
              <div className="space-y-4 rounded-xl bg-surface-1 p-3 text-body sm:p-4">
                {pestana === 'datos' &&
                  (tieneDatos ? (
                    <Bloque
                      icon={<User className="h-4 w-4" />}
                      titulo="Titular"
                      subtitulo={`${datos.nombre ?? ''} ${datos.apellido ?? ''}`.trim() || undefined}
                    >
                      <ResumenTitular d={datos as DatosPersonales} />
                    </Bloque>
                  ) : (
                    <Vacio>Todavía no completó sus datos personales.</Vacio>
                  ))}

                {pestana === 'integrantes' && (
                  <>
                    <Bloque
                      icon={<FileText className="h-4 w-4" />}
                      titulo="Documentación del titular"
                      subtitulo="Opcional en el form: puede enviarla más adelante."
                    >
                      <DocumentosPersona slots={slotsTitular} documentos={documentos} onVer={handlePreview} onDescargar={handleDescargar} />
                    </Bloque>

                    <Bloque
                      icon={<Users className="h-4 w-4" />}
                      titulo="Grupo familiar"
                      subtitulo={
                        integrantes.length === 0
                          ? 'Sin integrantes además del titular'
                          : `${integrantes.length + 1} personas: titular y ${integrantes.length} ${integrantes.length === 1 ? 'integrante' : 'integrantes'}`
                      }
                    >
                      {integrantes.length === 0 ? (
                        <p className="text-sm text-body">No cargó otros integrantes.</p>
                      ) : (
                        <div className="space-y-4">
                          {integrantes.map((i, idx) => (
                            <div key={i.id ?? idx} className="rounded-brand border border-line p-4">
                              <div className="mb-4 flex flex-wrap items-center gap-2">
                                <p className="text-sm font-semibold text-heading">
                                  {`${i.nombre ?? ''} ${i.apellido ?? ''}`.trim() || `Integrante ${idx + 1}`}
                                </p>
                                <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[11px] font-bold text-brand-text">
                                  {labelDe(VINCULO_OPTS, i.vinculo)}
                                </span>
                              </div>
                              <Datos>
                                <Dato label="DNI" value={i.dni} />
                                <Dato label="CUIL" value={i.cuil} />
                                <Dato label="Fecha de nacimiento" value={fechaAR(i.fecha_nacimiento)} />
                                <Dato label="Edad" value={conUnidad(i.edad, 'años')} />
                                <Dato label="Sexo" value={labelDe(SEXO_OPTS, i.sexo)} />
                                <Dato label="Nacionalidad" value={i.nacionalidad} />
                                <Dato label="Email" value={i.email} />
                                <Dato label="Peso" value={conUnidad(i.peso, 'kg')} />
                                <Dato label="Altura" value={conUnidad(i.altura, 'cm')} />
                              </Datos>
                              <div className="mt-4">
                                <DocumentosPersona
                                  slots={slotsIntegrante(i)}
                                  documentos={documentos}
                                  onVer={handlePreview}
                                  onDescargar={handleDescargar}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </Bloque>
                  </>
                )}

                {pestana === 'salud' &&
                  (salud.length === 0 ? (
                    <Vacio>Todavía no llegó a la declaración jurada de salud.</Vacio>
                  ) : (
                    <Bloque
                      icon={<HeartPulse className="h-4 w-4" />}
                      titulo="Declaración jurada de salud"
                      subtitulo="Lo declarado para cada integrante (las preguntas sin responder cuentan como pendientes)"
                    >
                      <div className="space-y-3">
                        {salud.map((p) => (
                          <SaludPersonaResumen key={p.id} persona={p} rol={rolSalud(p)} />
                        ))}
                      </div>
                    </Bloque>
                  ))}

                {pestana === 'confirmacion' && (
                  <>
                    <Bloque icon={<Wallet className="h-4 w-4" />} titulo="Plan elegido">
                      <Datos>
                        <Dato label="Plan" value={borrador.plan_nombre} />
                        <Dato label="Cuota mensual" value={borrador.total_final != null ? formatCurrency(borrador.total_final) : ''} />
                        <Dato
                          label="Forma de pago"
                          value={
                            MEDIOS_PAGO.find((m) => m.value === (datos.forma_pago || borrador.medio_pago))?.label ??
                            datos.forma_pago ??
                            borrador.medio_pago
                          }
                        />
                      </Datos>
                      {borrador.cotizacion_detalles.length > 0 && (
                        <>
                          <Subtitulo>Detalle de la cotización</Subtitulo>
                          <ul className="divide-y divide-line rounded-brand border border-line">
                            {borrador.cotizacion_detalles.map((c, idx) => (
                              <li key={idx} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                                <span className="min-w-0 truncate text-ink">
                                  {c.persona} <span className="text-xs text-brand-muted">· {c.vinculo} · {c.edad} años</span>
                                </span>
                                <span className="shrink-0 font-medium text-ink">{formatCurrency(Number(c.precio_final))}</span>
                              </li>
                            ))}
                          </ul>
                        </>
                      )}
                    </Bloque>

                    <Bloque icon={<ClipboardCheck className="h-4 w-4" />} titulo="Confirmación">
                      <div
                        className={`flex items-center gap-2 rounded-brand border px-3 py-2.5 text-sm ${
                          terminosAceptados ? 'border-brand-border bg-brand-soft text-brand-text' : 'border-line bg-surface-1 text-brand-muted'
                        }`}
                      >
                        {terminosAceptados ? <Check className="h-4 w-4" /> : <Minus className="h-4 w-4" />}
                        {terminosAceptados
                          ? 'Aceptó los términos y condiciones. Le falta revisar y enviar la solicitud.'
                          : 'Todavía no aceptó los términos y condiciones.'}
                      </div>
                    </Bloque>
                  </>
                )}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <DocumentPreviewDialog
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        url={previewUrl}
        mime={previewMime}
        name={previewNombre}
      />
    </>
  )
}
