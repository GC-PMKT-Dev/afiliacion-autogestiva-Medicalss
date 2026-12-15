'use client'

import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  Loader2,
  CheckCircle2,
  Clock,
  XCircle,
  Upload,
  FileCheck,
  AlertCircle,
  Wallet,
  User,
  Users,
  HeartPulse,
  MapPin,
  Briefcase,
  Stethoscope,
  FileText,
  ExternalLink,
} from 'lucide-react'
import { AutogestionShell, SectionCard, SectionHeaderIcon } from '@/components/autogestion/chrome'
import apiCliente from '@/lib/api-cliente'
import { ENDPOINTS, BASE_PATH } from '@/lib/config'
import { formatCurrency } from '@/lib/format'
import { MEDIOS_PAGO } from '@/lib/medios-pago'
import {
  GRUPOS_PREGUNTAS_GENERALES,
  GRUPO_FEMENINO,
  COBERTURA_OPTIONS,
} from '@/components/autogestion/poliza/preguntasSalud'

// ── Tipos ──────────────────────────────────────────────────────────────────
interface DocFaltante {
  integrante_index: number | null
  tipo_documento: string
  tipo_label: string
  persona: string
}
interface DocCargado {
  id: number
  tipo_documento: string
  tipo_label: string
  integrante_index: number | null
  persona: string
  nombre_archivo: string
  tipo_mime: string
  subido_at: string | null
  public_hash: string
}
interface EstadoResp {
  numero_poliza: string
  estado: string
  estado_label: string
  motivo: string | null
  actualizado_at: string | null
  creado_at: string | null
  cotizacion: {
    plan_nombre: string | null
    total_final: number
    total_bruto: number
    total_descuento_aporte: number
    total_descuento_promocion: number
    medio_pago: string | null
    descuento_medio_pago: number | null
    tipo_afiliacion: string | null
    detalles: {
      persona: string
      vinculo: string
      edad: number
      tipo_afiliacion: string | null
      precio_base: number
      descuento_aporte: number
      descuento_promocion: number
      precio_final: number
    }[]
  } | null
  solicitud: {
    datos_personales: Record<string, any>
    integrantes: Record<string, any>[]
    referencias: any[]
    declaracion_salud: Record<string, any>
  }
  documentos_cargados: DocCargado[]
  documentos_faltantes: DocFaltante[]
}

const ESTADO_ICON: Record<string, { icon: typeof Clock; clase: string }> = {
  Aprobada: { icon: CheckCircle2, clase: 'text-brand-text' },
  'No aprobada': { icon: XCircle, clase: 'text-red-600' },
}

const num = (v: any) => (v == null || v === '' ? 0 : Number(v))
const medioPagoLabel = (v: string | null) => MEDIOS_PAGO.find((m) => m.value === v)?.label || v || '—'
const TIPO_AFILIACION_LABELS: Record<string, string> = {
  '1': 'Particular / Autónomo',
  '2': 'Relación de dependencia',
  '3': 'Monotributista',
}
const docPublicUrl = (hash: string) => `${BASE_PATH}/poliza-documentos/public/${hash}`
const fecha = (v: any) => (v ? new Date(v).toLocaleDateString('es-AR') : '—')
const coberturaLabel = (v: string) => COBERTURA_OPTIONS.find((o: any) => o.value === v)?.label || v || '—'

// ── Presentacionales (solo lectura) ───────────────────────────────────────
function Campo({ label, value }: { label: string; value: any }) {
  const v = value === 0 || value ? String(value) : ''
  return (
    <div className="min-w-0">
      <p className="text-[10px] font-bold uppercase tracking-widest text-brand-muted">{label}</p>
      <p data-clarity-mask="true" className="mt-0.5 break-words text-sm font-medium text-ink">{v || '—'}</p>
    </div>
  )
}
function Grid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">{children}</div>
}

function DdjjPersona({
  titulo,
  esMujer,
  respuestas,
  cobertura,
  medicacion,
  adicionales,
}: {
  titulo: string
  esMujer: boolean
  respuestas: Record<string, any>
  cobertura: Record<string, any>
  medicacion: string
  adicionales: Record<string, any>
}) {
  const grupos = esMujer ? [...GRUPOS_PREGUNTAS_GENERALES, GRUPO_FEMENINO] : GRUPOS_PREGUNTAS_GENERALES
  const menstruacion = respuestas?.ultima_menstruacion

  return (
    <div data-clarity-mask="true" className="rounded-brand border border-line bg-white p-4 sm:p-5">
      <SectionHeaderIcon icon={<Stethoscope className="h-4 w-4" />} title={`Salud de ${titulo}`} />

      <div className="mt-3 space-y-4">
        {grupos.map((grupo) => (
          <div key={grupo.id}>
            <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-brand-muted">{grupo.label}</p>
            <div className="space-y-1.5">
              {grupo.preguntas.map((p) => {
                const r = respuestas?.[p.id]
                const si = r?.respuesta === 'si' || r?.respuesta === true
                return (
                  <div
                    key={p.id}
                    className={`rounded-brand border p-2.5 text-sm ${
                      si ? 'border-amber-300 bg-amber-50' : 'border-line bg-surface-1'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span className="leading-snug text-ink">{p.texto}</span>
                      <span
                        className={`shrink-0 rounded-brand px-2 py-0.5 text-[11px] font-bold uppercase ${
                          si ? 'bg-amber-500 text-white' : 'bg-line text-brand-muted'
                        }`}
                      >
                        {r ? (si ? 'Sí' : 'No') : '—'}
                      </span>
                    </div>
                    {si && r?.detalle && (
                      <p className="mt-1.5 border-t border-amber-200 pt-1.5 text-xs text-body">{r.detalle}</p>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        ))}

        {esMujer && menstruacion && (
          <div>
            <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-brand-muted">Última menstruación</p>
            <div className="rounded-brand border border-line bg-surface-1 p-2.5 text-sm text-ink">
              {menstruacion.corresponde === 'no'
                ? `No corresponde — ${menstruacion.detalle || '—'}`
                : `Fecha: ${fecha(menstruacion.respuesta)}${menstruacion.detalle ? ` — ${menstruacion.detalle}` : ''}`}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 border-t border-line pt-3 sm:grid-cols-2">
          <Campo label="Última cobertura médica" value={coberturaLabel(cobertura?.cobertura)} />
          {cobertura?.cobertura && cobertura.cobertura !== 'ninguna' && (
            <>
              <Campo label="Desde" value={fecha(cobertura.fecha_desde)} />
              <Campo label="Hasta" value={fecha(cobertura.fecha_hasta)} />
              <Campo label="Motivo de baja" value={cobertura.motivo_baja} />
            </>
          )}
          <Campo label="Medicación habitual" value={medicacion} />
          <Campo label="Médico de familia / tratante" value={adicionales?.medico_tratante} />
          <Campo label="Instituciones de atención anteriores" value={adicionales?.instituciones_anteriores} />
          <Campo label="Datos adicionales" value={adicionales?.declaracion_adicional} />
        </div>
      </div>
    </div>
  )
}

function DocUploader({
  token,
  doc,
  onSubido,
}: {
  token: string
  doc: DocFaltante
  onSubido: (faltantes: DocFaltante[]) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [subiendo, setSubiendo] = useState(false)

  const subir = async (file: File) => {
    setSubiendo(true)
    try {
      const fd = new FormData()
      fd.append('documento', file)
      fd.append('token', token)
      fd.append('tipo_documento', doc.tipo_documento)
      if (doc.integrante_index !== null) fd.append('integrante_index', String(doc.integrante_index))
      const { data } = await apiCliente.post(`${ENDPOINTS.CLIENTES}/polizas/estado/documentos`, fd)
      toast.success('Documento subido', {
        description: (
          <>
            {doc.tipo_label} — <span data-clarity-mask="true">{doc.persona}</span>
          </>
        ),
      })
      onSubido(data.documentos_faltantes ?? [])
    } catch (err: any) {
      toast.error('No se pudo subir', {
        description: err.response?.data?.message ?? 'Intentá de nuevo en un momento.',
      })
    } finally {
      setSubiendo(false)
    }
  }

  return (
    <div className="flex items-center justify-between gap-3 rounded-brand border border-line bg-surface-1 p-3">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-ink">{doc.tipo_label}</p>
        <p data-clarity-mask="true" className="truncate text-xs text-brand-muted">{doc.persona}</p>
      </div>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={subiendo}
        className="flex shrink-0 items-center gap-1.5 rounded-brand bg-brand-cta px-3 py-2 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-brand disabled:opacity-40"
      >
        {subiendo ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
        {subiendo ? 'Subiendo' : 'Subir'}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/*,.pdf"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) subir(f)
          e.target.value = ''
        }}
      />
    </div>
  )
}

function EstadoContent() {
  // El token viene en el fragmento (#token=…), que el navegador no manda al
  // servidor: así no queda en los logs de nginx. null = todavía no se leyó.
  const [token, setToken] = useState<string | null>(null)

  useEffect(() => {
    const leerToken = () => setToken(new URLSearchParams(window.location.hash.slice(1)).get('token') ?? '')
    leerToken()
    window.addEventListener('hashchange', leerToken)
    return () => window.removeEventListener('hashchange', leerToken)
  }, [])

  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [data, setData] = useState<EstadoResp | null>(null)

  const cargar = useCallback(async () => {
    if (token === null) return
    if (!token) {
      setError('El enlace no es válido o venció. Pedí uno nuevo desde «Ver mi solicitud».')
      setCargando(false)
      return
    }
    try {
      const { data } = await apiCliente.get(`${ENDPOINTS.CLIENTES}/polizas/estado`, {
        headers: { 'X-Estado-Token': token },
      })
      setData(data)
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'No pudimos cargar el estado de tu solicitud.')
    } finally {
      setCargando(false)
    }
  }, [token])

  useEffect(() => {
    cargar()
  }, [cargar])

  if (cargando) {
    return (
      <AutogestionShell>
        <div className="flex h-[50vh] items-center justify-center">
          <Loader2 className="size-6 animate-spin text-brand/40" />
        </div>
      </AutogestionShell>
    )
  }

  if (error || !data) {
    return (
      <AutogestionShell>
        <div className="mx-auto max-w-md rounded-brand-lg border border-line bg-white p-10 text-center shadow-sm">
          <AlertCircle className="mx-auto mb-4 h-12 w-12 text-amber-500" />
          <h2 className="text-lg font-bold text-heading">No pudimos abrir tu solicitud</h2>
          <p className="mt-2 text-sm text-body">{error}</p>
        </div>
      </AutogestionShell>
    )
  }

  const meta = ESTADO_ICON[data.estado_label] ?? { icon: Clock, clase: 'text-brand' }
  const EstadoIcon = meta.icon
  const faltantes = data.documentos_faltantes
  const cargados = data.documentos_cargados
  const cot = data.cotizacion
  const dp = data.solicitud.datos_personales || {}
  const integrantes = data.solicitud.integrantes || []
  const ds = data.solicitud.declaracion_salud || {}
  const respuestas = ds.respuestas || {}
  const coberturas = ds.coberturaAnterior || ds.cobertura_anterior || {}
  const medicaciones = ds.medicacion || {}
  const adicionales = ds.datos_adicionales || {}
  const esRelDep = String(dp.tipo_afiliacion) === '2'
  const desconoce = (k: string) => String(dp.fiscal_desconoce || '').split(',').filter(Boolean).includes(k)
  const fiscalVal = (k: string, v: any) => (desconoce(k) ? 'No lo sé' : v)

  const personas = [
    { nombre: `${dp.nombre || ''} ${dp.apellido || ''}`.trim() || 'Titular', sexo: dp.sexo },
    ...integrantes.map((i, idx) => ({
      nombre: `${i.nombre || ''} ${i.apellido || ''}`.trim() || `Integrante ${idx + 1}`,
      sexo: i.sexo,
    })),
  ]

  return (
    <AutogestionShell>
      <div className="mx-auto max-w-2xl space-y-5">
        {/* Estado */}
        <SectionCard>
          <div className="text-center">
            <EstadoIcon className={`mx-auto mb-3 h-12 w-12 ${meta.clase}`} />
            <p className="text-[10px] font-bold uppercase tracking-widest text-brand-muted">
              Solicitud {data.numero_poliza}
            </p>
            <h2 className="mt-1 text-2xl font-extrabold tracking-[-0.02em] text-heading">{data.estado_label}</h2>
            {data.motivo && <p className="mt-2 text-sm text-body">{data.motivo}</p>}
            <p className="mt-2 text-xs text-brand-muted">
              {data.creado_at && <>Generada el {fecha(data.creado_at)}. </>}
              {data.actualizado_at && <>Última actualización: {fecha(data.actualizado_at)}.</>}
            </p>
          </div>
        </SectionCard>

        {/* Cotización */}
        {cot && (
          <SectionCard>
            <SectionHeaderIcon icon={<Wallet className="h-4 w-4" />} title="Tu cotización" />
            <div className="mt-3 space-y-3">
              <div className="flex items-end justify-between rounded-brand bg-brand-soft p-4">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-brand-muted">Plan</p>
                  <p className="text-lg font-extrabold text-heading">{cot.plan_nombre || '—'}</p>
                  <p className="text-xs text-brand-muted">{cot.tipo_afiliacion || ''}</p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-brand-muted">Cuota mensual</p>
                  <p className="text-xl font-extrabold text-brand-text">{formatCurrency(num(cot.total_final))}</p>
                </div>
              </div>
              <Grid>
                <Campo label="Valor de lista" value={formatCurrency(num(cot.total_bruto))} />
                <Campo label="Aportes (Ley 19032)" value={`- ${formatCurrency(num(cot.total_descuento_aporte))}`} />
                <Campo label="Promoción" value={`- ${formatCurrency(num(cot.total_descuento_promocion))}`} />
                <Campo label="Medio de pago" value={medioPagoLabel(cot.medio_pago)} />
                {cot.descuento_medio_pago != null && (
                  <Campo label="Descuento medio de pago" value={`${Math.round(num(cot.descuento_medio_pago) * 100)}%`} />
                )}
              </Grid>
              {cot.detalles.length > 0 && (
                <div className="overflow-x-auto rounded-brand border border-line">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-surface-1 text-brand-muted">
                      <tr>
                        <th className="px-3 py-2 font-bold">Persona</th>
                        <th className="px-3 py-2 font-bold">Vínculo</th>
                        <th className="px-3 py-2 font-bold">Edad</th>
                        <th className="px-3 py-2 text-right font-bold">Cuota</th>
                      </tr>
                    </thead>
                    <tbody>
                      {cot.detalles.map((d, i) => (
                        <tr key={i} className="border-t border-line">
                          <td data-clarity-mask="true" className="px-3 py-2 font-medium text-ink">{d.persona}</td>
                          <td className="px-3 py-2 text-body">{d.vinculo}</td>
                          <td className="px-3 py-2 text-body">{d.edad}</td>
                          <td className="px-3 py-2 text-right font-medium text-ink">{formatCurrency(num(d.precio_final))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </SectionCard>
        )}

        {/* Datos del titular */}
        <SectionCard>
          <SectionHeaderIcon icon={<User className="h-4 w-4" />} title="Datos del titular" />
          <div className="mt-3">
            <Grid>
              <Campo label="Nombre" value={dp.nombre} />
              <Campo label="Apellido" value={dp.apellido} />
              <Campo label="DNI" value={dp.dni} />
              <Campo label="CUIL" value={dp.cuil} />
              <Campo label="Fecha de nacimiento" value={fecha(dp.fecha_nacimiento)} />
              <Campo label="Edad" value={dp.edad} />
              <Campo label="Sexo" value={dp.sexo} />
              <Campo label="Email" value={dp.email} />
              <Campo label="Teléfono" value={dp.telefono} />
              <Campo label="Estado civil" value={dp.estado_civil} />
              <Campo label="Nacionalidad" value={dp.nacionalidad} />
            </Grid>
          </div>
        </SectionCard>

        {/* Datos físicos */}
        <SectionCard>
          <SectionHeaderIcon icon={<HeartPulse className="h-4 w-4" />} title="Datos físicos" />
          <div className="mt-3">
            <Grid>
              <Campo label="Peso (kg)" value={dp.peso} />
              <Campo label="Altura (cm)" value={dp.altura} />
            </Grid>
          </div>
        </SectionCard>

        {/* Domicilio */}
        <SectionCard>
          <SectionHeaderIcon icon={<MapPin className="h-4 w-4" />} title="Domicilio" />
          <div className="mt-3">
            <Grid>
              <Campo label="Calle" value={dp.direccion} />
              <Campo label="Número" value={dp.numero} />
              <Campo label="Piso" value={dp.piso} />
              <Campo label="Depto" value={dp.dpto} />
              <Campo label="Código postal" value={dp.cod_postal} />
              <Campo label="Localidad" value={dp.localidad} />
            </Grid>
          </div>
        </SectionCard>

        {/* Información fiscal y de pago */}
        <SectionCard>
          <SectionHeaderIcon icon={<Briefcase className="h-4 w-4" />} title="Información fiscal y de pago" />
          <div className="mt-3">
            <Grid>
              <Campo label="Tipo de afiliación" value={TIPO_AFILIACION_LABELS[String(dp.tipo_afiliacion)] || '—'} />
              <Campo label="Forma de pago" value={medioPagoLabel(dp.forma_pago)} />
              {String(dp.tipo_afiliacion) !== '1' && (
                <Campo label="Obra social anterior" value={fiscalVal('obra_social', dp.obra_social)} />
              )}
              {dp.obra_social === 'Otra' && (
                <Campo label="Obra social (detalle)" value={fiscalVal('obra_social_otra', dp.obra_social_otra)} />
              )}
              {esRelDep && (
                <>
                  <Campo label="Razón social del empleador" value={fiscalVal('empresa_razon_social', dp.empresa_razon_social)} />
                  <Campo label="CUIT del empleador" value={fiscalVal('empresa_cuit', dp.empresa_cuit)} />
                  <Campo label="Dirección del empleador" value={fiscalVal('empresa_direccion', dp.empresa_direccion)} />
                  <Campo label="CP del empleador" value={fiscalVal('empresa_codigo_postal', dp.empresa_codigo_postal)} />
                  <Campo label="Localidad del empleador" value={fiscalVal('empresa_localidad', dp.empresa_localidad)} />
                  <Campo label="Teléfono del empleador" value={fiscalVal('empresa_telefono', dp.empresa_telefono)} />
                </>
              )}
            </Grid>
          </div>
        </SectionCard>

        {/* Integrantes */}
        {integrantes.length > 0 && (
          <SectionCard>
            <SectionHeaderIcon icon={<Users className="h-4 w-4" />} title={`Grupo familiar (${integrantes.length})`} />
            <div className="mt-3 space-y-4">
              {integrantes.map((i, idx) => (
                <div key={idx} className="rounded-brand border border-line bg-white p-4">
                  <p data-clarity-mask="true" className="mb-2 text-sm font-bold text-heading">
                    {`${i.nombre || ''} ${i.apellido || ''}`.trim() || `Integrante ${idx + 1}`}
                  </p>
                  <Grid>
                    <Campo label="Vínculo" value={i.vinculo} />
                    <Campo label="DNI" value={i.dni} />
                    <Campo label="CUIL" value={i.cuil} />
                    <Campo label="Fecha de nacimiento" value={fecha(i.fecha_nacimiento)} />
                    <Campo label="Edad" value={i.edad} />
                    <Campo label="Sexo" value={i.sexo} />
                    <Campo label="Email" value={i.email} />
                    <Campo label="Peso (kg)" value={i.peso} />
                    <Campo label="Altura (cm)" value={i.altura} />
                  </Grid>
                </div>
              ))}
            </div>
          </SectionCard>
        )}

        {/* Declaración jurada de salud */}
        <SectionCard>
          <SectionHeaderIcon icon={<Stethoscope className="h-4 w-4" />} title="Declaración jurada de salud" />
          <div className="mt-3 space-y-4">
            {personas.map((p, idx) => (
              <DdjjPersona
                key={idx}
                titulo={p.nombre}
                esMujer={p.sexo === 'femenino'}
                respuestas={respuestas[String(idx)] || {}}
                cobertura={coberturas[String(idx)] || {}}
                medicacion={medicaciones[String(idx)] || ''}
                adicionales={adicionales[String(idx)] || {}}
              />
            ))}
          </div>
        </SectionCard>

        {/* Documentación */}
        <SectionCard>
          <SectionHeaderIcon icon={<FileText className="h-4 w-4" />} title="Documentación" />

          {cargados.length > 0 && (
            <div className="mt-3 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-brand-muted">Cargados</p>
              {cargados.map((d) => (
                <div key={d.id} className="flex items-center justify-between gap-3 rounded-brand border border-line bg-surface-1 p-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">
                      {d.tipo_label} <span data-clarity-mask="true" className="font-normal text-brand-muted">— {d.persona}</span>
                    </p>
                    <p data-clarity-mask="true" className="truncate text-xs text-brand-muted">
                      {d.nombre_archivo}
                      {d.subido_at ? ` · ${fecha(d.subido_at)}` : ''}
                    </p>
                  </div>
                  <a
                    href={docPublicUrl(d.public_hash)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex shrink-0 items-center gap-1.5 rounded-brand border border-line px-3 py-2 text-xs font-bold uppercase tracking-wider text-brand-text transition-colors hover:bg-white"
                  >
                    <ExternalLink className="size-3.5" /> Ver
                  </a>
                </div>
              ))}
            </div>
          )}

          {faltantes.length > 0 ? (
            <div className="mt-4 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-brand-muted">Pendientes</p>
              <p className="text-xs text-brand-muted">Subí estos documentos para que podamos seguir con tu afiliación.</p>
              {faltantes.map((doc) => (
                <DocUploader
                  key={`${doc.integrante_index ?? 'T'}:${doc.tipo_documento}`}
                  token={token ?? ''}
                  doc={doc}
                  onSubido={(nuevos) => setData((prev) => (prev ? { ...prev, documentos_faltantes: nuevos } : prev))}
                />
              ))}
            </div>
          ) : (
            <div className="mt-3 flex items-center justify-center gap-2 rounded-brand border border-brand-border bg-brand-soft p-3 text-sm font-medium text-brand-text">
              <FileCheck className="h-4 w-4" />
              Tenemos toda tu documentación.
            </div>
          )}
        </SectionCard>

        <p className="text-center text-xs text-brand-muted">
          Esta pantalla es solo de consulta. Guardá el enlace para volver cuando quieras.
        </p>
      </div>
    </AutogestionShell>
  )
}

export default function EstadoPage() {
  return (
    <Suspense fallback={null}>
      <EstadoContent />
    </Suspense>
  )
}
