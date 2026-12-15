'use client'

import { useEffect, useRef } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, ClipboardCheck, FileText, HeartPulse, Loader2, Minus, Pencil, Send, User, Users, Wallet, X } from 'lucide-react'
import { PrimaryButton } from '@/components/autogestion/chrome'
import { formatCurrency } from '@/lib/format'
import { MEDIOS_PAGO } from '@/lib/medios-pago'
import { esDocRemoto, type DocValor } from '@/lib/poliza-borrador'
import { ESTADO_CIVIL_OPTS, SEXO_OPTS, TIPO_AFILIACION_LABELS } from './PasoDatos'
import { VINCULO_OPTS } from './PasoIntegrantes'
import { estadoGrupo, gruposDe } from './PasoSalud'
import { COBERTURA_OPTIONS } from './preguntasSalud'
import type { DatosPersonales, IntegranteForm, SaludPersona } from './types'

// Revisión final de la solicitud: muestra TODO lo que la persona cargó (datos,
// grupo familiar, documentación y DDJJ de salud) para que lo confirme antes de
// enviarla. Reemplaza a la previsualización en PDF de la póliza.

// Los bloques de lectura (Dato, Datos, Subtitulo, SaludPersonaResumen) también
// los usa el backoffice para ver el detalle de una solicitud en curso
// (app/backoffice/borradores/detalle-dialog.tsx).

type Opcion = { value: string; label: string }
export const labelDe = (opts: Opcion[], v: string) => opts.find((o) => o.value === v)?.label ?? v

/** "1990-05-31" → "31/05/1990" (sin pasar por Date: evita el corrimiento de zona horaria). */
export function fechaAR(iso: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '')
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso
}

export const conUnidad = (v: string, unidad: string) => (v ? `${v} ${unidad}` : '')

const SECCIONES = [
  { id: 'revision-plan', label: 'Plan' },
  { id: 'revision-titular', label: 'Titular' },
  { id: 'revision-documentacion', label: 'Documentación' },
  { id: 'revision-grupo', label: 'Grupo familiar' },
  { id: 'revision-salud', label: 'Salud' },
]

export function Dato({ label, value, className = '' }: { label: string; value?: string | null; className?: string }) {
  const vacio = !value || !value.trim()
  return (
    <div className={`min-w-0 ${className}`}>
      <dt className="text-[10px] font-bold uppercase tracking-wider text-brand-muted">{label}</dt>
      <dd className={`mt-0.5 whitespace-pre-line break-words text-sm ${vacio ? 'italic text-brand-muted' : 'font-medium text-ink'}`}>
        {vacio ? 'No informado' : value}
      </dd>
    </div>
  )
}

export function Datos({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <dl className={`grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3 ${className}`}>{children}</dl>
}

export function Subtitulo({ children }: { children: React.ReactNode }) {
  return (
    <h4 className="mb-3 mt-5 border-t border-line pt-5 text-[11px] font-bold uppercase tracking-widest text-heading first:mt-0 first:border-0 first:pt-0">
      {children}
    </h4>
  )
}

function Bloque({
  id,
  icon,
  titulo,
  subtitulo,
  onEditar,
  children,
}: {
  id: string
  icon: React.ReactNode
  titulo: string
  subtitulo?: string
  onEditar?: () => void
  children: React.ReactNode
}) {
  return (
    <section id={id} className="scroll-mt-3 rounded-brand-lg border border-line bg-white p-5 shadow-sm sm:p-6">
      <header className="mb-5 flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-brand text-white">{icon}</div>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold tracking-tight text-heading">{titulo}</h3>
            {subtitulo && <p className="text-xs text-brand-muted">{subtitulo}</p>}
          </div>
        </div>
        {onEditar && (
          <button
            type="button"
            onClick={onEditar}
            className="flex shrink-0 items-center gap-1.5 rounded-brand border border-brand-border px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-brand-text transition-colors hover:bg-brand-soft"
          >
            <Pencil className="h-3.5 w-3.5" />
            Editar
          </button>
        )}
      </header>
      <div>{children}</div>
    </section>
  )
}

function DocChip({ label, valor }: { label: string; valor: DocValor }) {
  const nombre = valor instanceof File ? valor.name : esDocRemoto(valor) ? valor.nombre : ''
  return (
    <li
      className={`flex min-w-0 items-center gap-2 rounded-brand border px-3 py-2 text-xs ${
        valor ? 'border-brand-border bg-brand-soft text-brand-text' : 'border-line bg-surface-1 text-brand-muted'
      }`}
    >
      {valor ? <Check className="h-3.5 w-3.5 shrink-0" /> : <Minus className="h-3.5 w-3.5 shrink-0" />}
      <span className="shrink-0 font-semibold">{label}</span>
      <span className="truncate">{valor ? `· ${nombre || 'Adjuntado'}` : '· No adjuntado'}</span>
    </li>
  )
}

export function SaludPersonaResumen({ persona, rol }: { persona: SaludPersona; rol: string }) {
  const grupos = gruposDe(persona)
  const conAntecedentes = grupos.filter((g) => estadoGrupo(persona, g) === true)
  const sinAntecedentes = grupos.filter((g) => estadoGrupo(persona, g) !== true)
  const n = conAntecedentes.length
  const tieneCobertura = !!persona.cobertura && persona.cobertura !== 'ninguna'

  return (
    <div className="rounded-brand border border-line p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-heading">{persona.nombre}</p>
          <p className="text-[10px] font-bold uppercase tracking-wider text-brand-muted">{rol}</p>
        </div>
        <span
          className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
            n === 0 ? 'bg-brand-soft text-brand-text' : 'bg-plan-3 text-white'
          }`}
        >
          {n === 0 ? 'Sin antecedentes declarados' : `Declaró antecedentes en ${n} ${n === 1 ? 'sección' : 'secciones'}`}
        </span>
      </div>

      {n > 0 && (
        <ul className="space-y-3">
          {conAntecedentes.map((g) => {
            const si = g.preguntas.filter((p) => persona.cuestionario[p.id]?.respuesta === true)
            return (
              <li key={g.id} className="rounded-brand border border-brand-border bg-surface-2 p-3 sm:p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-brand-text">{g.label}</p>
                {si.length === 0 ? (
                  <p className="mt-1 text-sm text-body">Respondió NO a todas las preguntas de la sección.</p>
                ) : (
                  <ul className="mt-2 space-y-3">
                    {si.map((p) => (
                      <li key={p.id} className="text-sm">
                        <p className="font-medium text-ink">
                          <span className="mr-1.5 inline-block rounded bg-brand px-1.5 py-0.5 align-middle text-[10px] font-bold leading-none text-white">
                            SÍ
                          </span>
                          {p.texto}
                        </p>
                        <p className="mt-1 whitespace-pre-line break-words border-l-2 border-brand-border pl-3 text-body">
                          {persona.cuestionario[p.id]?.detalle?.trim() || 'Sin detalle'}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
                {si.length > 0 && si.length < g.preguntas.length && (
                  <p className="mt-2 text-xs text-brand-muted">
                    NO en {g.preguntas.length - si.length === 1 ? 'la otra pregunta' : `las otras ${g.preguntas.length - si.length} preguntas`} de la sección.
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {sinAntecedentes.length > 0 && (
        <div className={n > 0 ? 'mt-4' : ''}>
          <p className="text-[10px] font-bold uppercase tracking-wider text-brand-muted">Respondió NO en</p>
          <ul className="mt-1.5 flex flex-wrap gap-1.5">
            {sinAntecedentes.map((g) => (
              <li key={g.id} className="rounded-full border border-line bg-surface-1 px-2.5 py-1 text-[11px] font-medium text-body">
                {g.label}
              </li>
            ))}
          </ul>
        </div>
      )}

      <dl className="mt-5 grid grid-cols-1 gap-x-6 gap-y-3 border-t border-line pt-4 sm:grid-cols-2">
        {persona.esMujer && (
          <Dato
            label="Última menstruación"
            value={
              persona.menstruacion.corresponde === 'si'
                ? fechaAR(persona.menstruacion.fecha)
                : ['No corresponde', persona.menstruacion.detalle.trim()].filter(Boolean).join(' · ')
            }
          />
        )}
        <Dato label="Última cobertura médica" value={persona.cobertura ? labelDe(COBERTURA_OPTIONS, persona.cobertura) : ''} />
        {tieneCobertura && (
          <>
            <Dato
              label="Período de cobertura"
              value={[fechaAR(persona.coberturaFechaDesde), fechaAR(persona.coberturaFechaHasta)].filter(Boolean).join(' al ')}
            />
            <Dato label="Motivo de baja" value={persona.coberturaMotivoBaja} />
          </>
        )}
        <Dato label="Médico de familia o tratante" value={persona.medicoTratante} />
        <Dato label="Instituciones de atención anteriores" value={persona.institucionesAnteriores} />
        <Dato label="Datos adicionales" value={persona.datosAdicionales} className="sm:col-span-2" />
      </dl>
    </div>
  )
}

export function RevisionSolicitudModal({
  open,
  onClose,
  onConfirmar,
  onEditarPaso,
  enviando,
  plan,
  datosPersonales: d,
  docsTitular,
  integrantes,
  salud,
}: {
  open: boolean
  onClose: () => void
  /** Genera la solicitud. */
  onConfirmar: () => void
  /** Cierra la revisión y lleva al paso indicado (1 a 3). */
  onEditarPaso: (paso: number) => void
  enviando: boolean
  plan: { nombre: string; totalFinal: number }
  datosPersonales: DatosPersonales
  docsTitular: { dniFrente: DocValor; dniDorso: DocValor; extra: { label: string; valor: DocValor } | null }
  integrantes: IntegranteForm[]
  salud: SaludPersona[]
}) {
  const panelRef = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })

  // Bloquea el scroll de la página y lleva el foco al diálogo al abrir.
  useEffect(() => {
    if (!open) return
    const previo = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    panelRef.current?.focus()
    return () => {
      document.body.style.overflow = previo
    }
  }, [open])

  useEffect(() => {
    if (!open || enviando) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, enviando])

  const desconoce = (campo: keyof DatosPersonales) => (d.fiscal_desconoce || '').split(',').includes(campo)
  const fiscal = (campo: keyof DatosPersonales) => (desconoce(campo) ? 'No lo sé' : d[campo])
  const obraSocial = desconoce('obra_social')
    ? 'No lo sé'
    : d.obra_social === 'Otra'
      ? fiscal('obra_social_otra') || 'Otra'
      : d.obra_social
  const domicilio = [`${d.direccion} ${d.numero}`.trim(), d.piso && `Piso ${d.piso}`, d.dpto && `Depto ${d.dpto}`]
    .filter(Boolean)
    .join(', ')
  const nombreDe = (i: IntegranteForm, idx: number) => `${i.nombre} ${i.apellido}`.trim() || `Integrante ${idx + 1}`
  const rolSalud = (p: SaludPersona) => {
    if (p.id === 'titular') return 'Titular'
    const integrante = integrantes.find((i) => i.id === p.id)
    return integrante ? labelDe(VINCULO_OPTS, integrante.vinculo) : 'Integrante'
  }
  const irASeccion = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="revision-solicitud"
          className="fixed inset-0 z-[100] flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onClick={() => !enviando && onClose()}
        >
          <motion.div
            ref={panelRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="revision-titulo"
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 24, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="flex h-[100dvh] w-full max-w-3xl flex-col overflow-hidden bg-surface-1 shadow-xl outline-none sm:h-auto sm:max-h-[92vh] sm:rounded-brand-lg"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Encabezado */}
            <div className="border-b border-line bg-white px-4 pb-3 pt-4 sm:px-6 sm:pt-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <div className="mt-0.5 hidden h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-brand-soft text-brand-text sm:flex">
                    <ClipboardCheck className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 id="revision-titulo" className="text-lg font-bold tracking-tight text-heading">
                      Revisá tu solicitud antes de enviarla
                    </h2>
                    <p className="mt-0.5 text-sm text-body">
                      Esto es todo lo que vas a declarar. Si algo no es correcto, tocá «Editar» para corregirlo.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  disabled={enviando}
                  aria-label="Cerrar"
                  className="rounded p-1 text-brand-muted transition-colors hover:text-ink disabled:opacity-40"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav aria-label="Secciones de la revisión" className="-mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1 pb-1">
                {SECCIONES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => irASeccion(s.id)}
                    className="shrink-0 rounded-full border border-line bg-surface-1 px-3 py-1 text-[11px] font-semibold text-body transition-colors hover:border-brand-border hover:bg-brand-soft hover:text-brand-text"
                  >
                    {s.label}
                  </button>
                ))}
              </nav>
            </div>

            {/* Contenido (todos los datos cargados: no se graba en Clarity) */}
            <div data-clarity-mask="true" className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
              <Bloque id="revision-plan" icon={<Wallet className="h-4 w-4" />} titulo="Plan elegido">
                <Datos>
                  <Dato label="Plan" value={plan.nombre} />
                  <Dato label="Cuota mensual" value={formatCurrency(plan.totalFinal)} />
                  <Dato label="Forma de pago" value={MEDIOS_PAGO.find((m) => m.value === d.forma_pago)?.label ?? d.forma_pago} />
                </Datos>
              </Bloque>

              <Bloque
                id="revision-titular"
                icon={<User className="h-4 w-4" />}
                titulo="Titular"
                subtitulo={`${d.nombre} ${d.apellido}`.trim()}
                onEditar={() => onEditarPaso(1)}
              >
                <Subtitulo>Datos personales</Subtitulo>
                <Datos>
                  <Dato label="Nombre y apellido" value={`${d.nombre} ${d.apellido}`.trim()} />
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

                <Subtitulo>Información fiscal</Subtitulo>
                <Datos>
                  <Dato label="Tipo de afiliación" value={TIPO_AFILIACION_LABELS[d.tipo_afiliacion] ?? d.tipo_afiliacion} />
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
              </Bloque>

              <Bloque
                id="revision-documentacion"
                icon={<FileText className="h-4 w-4" />}
                titulo="Documentación del titular"
                subtitulo="Opcional: si no la adjuntaste, podés enviarla más adelante."
                onEditar={() => onEditarPaso(2)}
              >
                <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <DocChip label="DNI (frente)" valor={docsTitular.dniFrente} />
                  <DocChip label="DNI (dorso)" valor={docsTitular.dniDorso} />
                  {docsTitular.extra && <DocChip label={docsTitular.extra.label} valor={docsTitular.extra.valor} />}
                </ul>
              </Bloque>

              <Bloque
                id="revision-grupo"
                icon={<Users className="h-4 w-4" />}
                titulo="Grupo familiar"
                subtitulo={
                  integrantes.length === 0
                    ? 'Solicitud individual'
                    : `${integrantes.length + 1} personas: titular y ${integrantes.length} ${integrantes.length === 1 ? 'integrante' : 'integrantes'}`
                }
                onEditar={() => onEditarPaso(2)}
              >
                {integrantes.length === 0 ? (
                  <p className="text-sm text-body">No hay otros integrantes además del titular.</p>
                ) : (
                  <div className="space-y-4">
                    {integrantes.map((i, idx) => (
                      <div key={i.id} className="rounded-brand border border-line p-4 sm:p-5">
                        <div className="mb-4 flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-heading">{nombreDe(i, idx)}</p>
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
                        <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <DocChip label="DNI (frente)" valor={i.dniFrente} />
                          <DocChip label="DNI (dorso)" valor={i.dniDorso} />
                          {i.vinculo === 'pareja/conyuge' && <DocChip label="Recibo de sueldo" valor={i.reciboSueldo} />}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </Bloque>

              <Bloque
                id="revision-salud"
                icon={<HeartPulse className="h-4 w-4" />}
                titulo="Declaración jurada de salud"
                subtitulo="Lo que declaraste para cada integrante"
                onEditar={() => onEditarPaso(3)}
              >
                <div className="space-y-3">
                  {salud.map((p) => (
                    <SaludPersonaResumen key={p.id} persona={p} rol={rolSalud(p)} />
                  ))}
                </div>
              </Bloque>
            </div>

            {/* Pie */}
            <div className="border-t border-line bg-white px-4 py-4 sm:px-6">
              <p className="mb-3 text-xs text-brand-muted">
                Al confirmar declarás que la información es verdadera y completa. Tu solicitud será evaluada por el equipo
                comercial y el equipo médico.
              </p>
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end sm:gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={enviando}
                  className="rounded-brand px-4 py-3 text-sm font-bold uppercase tracking-wider text-brand-muted transition-colors hover:text-heading disabled:opacity-40"
                >
                  Seguir editando
                </button>
                <PrimaryButton type="button" className="sm:w-auto sm:px-8" disabled={enviando} onClick={onConfirmar}>
                  {enviando ? <Loader2 className="size-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  {enviando ? 'Enviando...' : 'Confirmar y enviar solicitud'}
                </PrimaryButton>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
