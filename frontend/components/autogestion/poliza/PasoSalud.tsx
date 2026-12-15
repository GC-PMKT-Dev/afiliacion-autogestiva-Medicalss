'use client'

import { useRef, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { ChevronDown, ChevronUp, ChevronLeft, ChevronRight, CheckCircle2, Check, Calendar, UserCheck, Building2, Stethoscope, Info } from 'lucide-react'
import { PField, PSelect, PTextarea, PillToggle, YesNoQuestion } from './fields'
import { FieldLabelSmall, FilledInput, SectionHeaderIcon } from '@/components/autogestion/chrome'
import { GRUPOS_PREGUNTAS_GENERALES, GRUPO_FEMENINO, type GrupoPreguntasSalud } from './preguntasSalud'
import type { SaludPersona } from './types'
import { useFocoCampo, type CampoFaltante, type SolicitudFoco } from './faltantes'

function groupKey(personaId: string, grupoId: string) {
  return `${personaId}:${grupoId}`
}

// Acento por persona (tokens de marca), para que al pasar de un integrante al
// otro se note el cambio. Clases literales: Tailwind no ve clases armadas.
const ACENTOS = [
  { bg: 'bg-brand', text: 'text-brand-text', border: 'border-brand', top: 'border-t-brand', soft: 'bg-brand/10', ring: 'ring-brand/30' },
  { bg: 'bg-plan-3', text: 'text-plan-3', border: 'border-plan-3', top: 'border-t-plan-3', soft: 'bg-plan-3/10', ring: 'ring-plan-3/30' },
  { bg: 'bg-plan-2', text: 'text-plan-2', border: 'border-plan-2', top: 'border-t-plan-2', soft: 'bg-plan-2/15', ring: 'ring-plan-2/40' },
  { bg: 'bg-plan-4', text: 'text-plan-4', border: 'border-plan-4', top: 'border-t-plan-4', soft: 'bg-plan-4/10', ring: 'ring-plan-4/30' },
]
const acentoDe = (idx: number) => ACENTOS[idx % ACENTOS.length]

const iniciales = (nombre: string) =>
  nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('') || '?'

// "Ninguna" escrito a mano (en vez de tildar la casilla) también cuenta como sin
// cobertura anterior: no se piden ni se guardan fechas ni motivo de baja.
const SIN_COBERTURA = new Set(['ninguna', 'ninguno', 'no', 'no tengo', 'no tuve', 'sin cobertura', 'nada', '-'])
export const sinCoberturaAnterior = (cobertura: string) =>
  SIN_COBERTURA.has(cobertura.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase())

/** Cobertura anterior en el formato de declaracion_salud.coberturaAnterior. */
export function coberturaAPoliza(persona: SaludPersona) {
  const sin = sinCoberturaAnterior(persona.cobertura)
  return {
    cobertura: persona.cobertura,
    fecha_desde: sin ? '' : persona.coberturaFechaDesde,
    fecha_hasta: sin ? '' : persona.coberturaFechaHasta,
    motivo_baja: sin ? '' : persona.coberturaMotivoBaja,
  }
}

const rolDe = (persona: SaludPersona, idx: number) => (persona.id === 'titular' ? 'Titular' : `Integrante ${idx}`)

export function gruposDe(persona: SaludPersona) {
  return persona.esMujer ? [...GRUPOS_PREGUNTAS_GENERALES, GRUPO_FEMENINO] : GRUPOS_PREGUNTAS_GENERALES
}

function progresoDe(persona: SaludPersona) {
  const grupos = gruposDe(persona)
  const total = grupos.reduce((acc, g) => acc + g.preguntas.length, 0)
  const respondidas = grupos.reduce(
    (acc, g) =>
      acc +
      g.preguntas.filter((p) => persona.cuestionario[p.id]?.respuesta !== null && persona.cuestionario[p.id]?.respuesta !== undefined).length,
    0,
  )
  return { total, respondidas, completa: personaSaludCompleta(persona) }
}

function Avatar({ nombre, idx, completa, size = 'md' }: { nombre: string; idx: number; completa?: boolean; size?: 'md' | 'lg' }) {
  const a = acentoDe(idx)
  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-full font-bold text-white ${a.bg} ${
        size === 'lg' ? 'h-11 w-11 text-sm' : 'h-8 w-8 text-[11px]'
      }`}
    >
      {completa ? <Check className={size === 'lg' ? 'h-5 w-5' : 'h-4 w-4'} /> : iniciales(nombre)}
    </div>
  )
}

/**
 * Respuesta de la sección: la explícita (botón SÍ/NO de la sección o derivada
 * al contestar preguntas) o, en borradores viejos sin `grupos`, la que surge
 * de las respuestas.
 */
export function estadoGrupo(persona: SaludPersona, grupo: GrupoPreguntasSalud): boolean | undefined {
  const explicito = persona.grupos?.[grupo.id]
  if (explicito !== undefined) return explicito
  const respuestas = grupo.preguntas.map((p) => persona.cuestionario[p.id]?.respuesta)
  if (respuestas.some((r) => r === true)) return true
  if (respuestas.every((r) => r === false)) return false
  return undefined
}

function GrupoSaludCard({
  grupo,
  numero,
  persona,
  estado,
  open,
  mostrarErrores,
  onToggleOpen,
  onToggleGrupo,
  onRespuesta,
  onDetalle,
}: {
  grupo: GrupoPreguntasSalud
  numero: number
  persona: SaludPersona
  estado: boolean | undefined
  open: boolean
  /** Se intentó avanzar con respuestas pendientes: se marcan. */
  mostrarErrores: boolean
  onToggleOpen: () => void
  onToggleGrupo: (value: boolean) => void
  onRespuesta: (preguntaId: string, v: boolean) => void
  onDetalle: (preguntaId: string, v: string) => void
}) {
  const answeredCount = grupo.preguntas.filter((p) => persona.cuestionario[p.id]?.respuesta !== null && persona.cuestionario[p.id]?.respuesta !== undefined).length
  const isComplete = answeredCount === grupo.preguntas.length
  const decidida = estado !== undefined
  const pendiente = (preguntaId: string) => {
    const r = persona.cuestionario[preguntaId]
    return r?.respuesta == null || (r.respuesta === true && !r.detalle.trim())
  }
  const invalid = mostrarErrores && grupo.preguntas.some((p) => pendiente(p.id))

  return (
    <div
      className={`overflow-hidden rounded-brand-lg border bg-white shadow-sm transition-shadow hover:shadow-md ${
        invalid ? 'border-red-300 ring-1 ring-red-200' : 'border-line'
      }`}
    >
      <div className="flex flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] text-xs font-bold transition-all ${
              decidida && isComplete
                ? 'bg-brand text-white'
                : decidida
                  ? 'bg-brand-soft text-brand-text'
                  : 'bg-surface-1 text-brand-muted/60'
            }`}
          >
            {decidida && isComplete ? <CheckCircle2 className="h-5 w-5" /> : decidida ? <Stethoscope className="h-5 w-5" /> : numero}
          </div>
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-sm font-bold leading-tight text-heading">{grupo.label}</h4>
              <span className="text-[10px] font-bold uppercase tracking-wider text-brand-muted">
                {answeredCount}/{grupo.preguntas.length}
              </span>
              {invalid && (
                <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
                  Falta responder
                </span>
              )}
            </div>
            {grupo.descripcion && <p className="text-xs leading-relaxed text-body">{grupo.descripcion}</p>}
          </div>
        </div>

        <div className="flex items-center gap-3 self-end sm:self-center">
          <span className="hidden text-[10px] font-bold uppercase tracking-widest text-brand-muted/60 sm:block">
            ¿Antecedentes?
          </span>
          <div className="flex items-center gap-1.5 rounded-brand bg-surface-1 p-1.5">
            <button
              id={idGrupo(persona.id, grupo.id)}
              type="button"
              onClick={() => onToggleGrupo(true)}
              aria-pressed={estado === true}
              className={`rounded-[6px] px-5 py-2 text-[11px] font-bold tracking-wider transition-all ${
                estado === true ? 'bg-brand text-white shadow-md shadow-brand/25' : 'text-brand-muted hover:text-heading'
              }`}
            >
              SÍ
            </button>
            <button
              type="button"
              onClick={() => onToggleGrupo(false)}
              aria-pressed={estado === false}
              className={`rounded-[6px] px-5 py-2 text-[11px] font-bold tracking-wider transition-all ${
                estado === false ? 'bg-brand text-white shadow-md shadow-brand/25' : 'text-brand-muted hover:text-heading'
              }`}
            >
              NO
            </button>
          </div>
          <button
            type="button"
            onClick={onToggleOpen}
            aria-expanded={open}
            className="rounded-brand p-2.5 text-brand-muted/60 transition-colors hover:bg-surface-1 hover:text-heading"
            aria-label={open ? 'Ocultar preguntas de la sección' : 'Ver preguntas de la sección'}
          >
            {open ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: 'easeInOut' }}
            className="overflow-hidden border-t border-line bg-surface-2"
          >
            <div className="space-y-6 px-4 py-6 sm:px-6">
              {grupo.preguntas.map((p) => (
                <YesNoQuestion
                  key={p.id}
                  id={idPregunta(persona.id, p.id)}
                  detalleId={idDetalle(persona.id, p.id)}
                  invalid={mostrarErrores && pendiente(p.id)}
                  texto={p.texto}
                  placeholder={p.placeholder}
                  respuesta={persona.cuestionario[p.id]?.respuesta ?? null}
                  detalle={persona.cuestionario[p.id]?.detalle ?? ''}
                  onRespuesta={(v) => onRespuesta(p.id, v)}
                  onDetalle={(v) => onDetalle(p.id, v)}
                />
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export function PasoSalud({
  salud,
  onChange,
  mostrarErrores = false,
  foco,
}: {
  salud: SaludPersona[]
  onChange: (s: SaludPersona[]) => void
  /** Se intentó avanzar con respuestas pendientes: se marcan. */
  mostrarErrores?: boolean
  /** Campo al que llevar el foco (lo pide la página). */
  foco?: SolicitudFoco | null
}) {
  // Las secciones arrancan comprimidas: SÍ las despliega, NO las oculta y la
  // flecha las abre/cierra a mano. Excepción: una sección en SÍ con preguntas o
  // detalles pendientes (p.ej. al retomar un borrador) arranca abierta, para no
  // esconder lo que falta completar.
  const [expandedGrupos, setExpandedGrupos] = useState<string[]>(() =>
    salud.flatMap((p) =>
      gruposDe(p)
        .filter(
          (g) =>
            estadoGrupo(p, g) === true &&
            g.preguntas.some((q) => {
              const r = p.cuestionario[q.id]
              return r?.respuesta == null || (r.respuesta === true && !r.detalle.trim())
            }),
        )
        .map((g) => groupKey(p.id, g.id)),
    ),
  )
  const isOpen = (key: string) => expandedGrupos.includes(key)

  const updatePersona = (id: string, patch: Partial<SaludPersona>) =>
    onChange(salud.map((p) => (p.id === id ? { ...p, ...patch } : p)))

  const setRespuesta = (personaId: string, grupo: GrupoPreguntasSalud, preguntaId: string, respuesta: boolean) => {
    const persona = salud.find((p) => p.id === personaId)
    if (!persona) return
    const cuestionario = {
      ...persona.cuestionario,
      [preguntaId]: { respuesta, detalle: respuesta ? (persona.cuestionario[preguntaId]?.detalle ?? '') : '' },
    }
    // La sección sigue a sus preguntas: con alguna en SÍ queda en SÍ; si no, en NO.
    const algunSi = grupo.preguntas.some((p) => cuestionario[p.id]?.respuesta === true)
    updatePersona(personaId, { cuestionario, grupos: { ...persona.grupos, [grupo.id]: algunSi } })
  }

  const setDetalle = (personaId: string, preguntaId: string, detalle: string) => {
    const persona = salud.find((p) => p.id === personaId)
    if (!persona) return
    updatePersona(personaId, {
      cuestionario: { ...persona.cuestionario, [preguntaId]: { ...persona.cuestionario[preguntaId], detalle } },
    })
  }

  const toggleGrupoOpen = (personaId: string, grupoId: string) => {
    const key = groupKey(personaId, grupoId)
    setExpandedGrupos((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]))
  }

  // Igual que la DDJJ de referencia (declaración-jurada-de-salud---prepaga):
  // NO en la sección → todas sus preguntas pasan a NO y la sección se oculta.
  // SÍ → se despliega y las preguntas quedan como estaban (sin responder hasta
  // que la persona elija SÍ o NO en cada una).
  const handleGrupoToggle = (personaId: string, grupo: GrupoPreguntasSalud, value: boolean) => {
    const persona = salud.find((p) => p.id === personaId)
    if (!persona) return
    const updated = { ...persona.cuestionario }
    grupo.preguntas.forEach((p) => {
      updated[p.id] = value ? (persona.cuestionario[p.id] ?? { respuesta: null, detalle: '' }) : { respuesta: false, detalle: '' }
    })
    updatePersona(personaId, { cuestionario: updated, grupos: { ...persona.grupos, [grupo.id]: value } })

    const key = groupKey(personaId, grupo.id)
    // SÍ despliega la sección; NO la oculta.
    setExpandedGrupos((prev) => {
      if (value) return prev.includes(key) ? prev : [...prev, key]
      return prev.filter((k) => k !== key)
    })
  }

  // Con más de un integrante se muestra una persona a la vez (selector arriba),
  // así el cambio de una declaración a la otra es evidente.
  const [activa, setActiva] = useState(0)
  const idx = Math.min(activa, Math.max(0, salud.length - 1))
  const persona = salud[idx]
  const varias = salud.length > 1
  const topRef = useRef<HTMLDivElement>(null)

  const irAPersona = (i: number) => {
    setActiva(i)
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  // Al pedir foco: se muestra la persona del campo y, si hace falta, se abre la
  // sección (preguntas sin responder o detalle pendiente dentro de un SÍ).
  useFocoCampo(foco, (id) => {
    const f = faltantesSalud(salud).find((x) => x.id === id)
    if (!f?.meta) return
    const i = salud.findIndex((p) => p.id === f.meta?.personaId)
    if (i !== -1) setActiva(i)
    if (f.meta.expandir && f.meta.grupoId) {
      const key = groupKey(f.meta.personaId, f.meta.grupoId)
      setExpandedGrupos((prev) => (prev.includes(key) ? prev : [...prev, key]))
    }
  })

  if (!persona) return null

  const grupos = gruposDe(persona)
  const progreso = progresoDe(persona)
  const acento = acentoDe(idx)
  const pendientes = salud.filter((p, i) => i !== idx && !personaSaludCompleta(p))
  const faltantesDePersona = faltantesPersona(persona)
  const falta = (id: string) => mostrarErrores && faltantesDePersona.some((f) => f.id === id)

  return (
    // data-clarity-mask: la DDJJ de salud no se graba (ni nombres ni respuestas).
    <div ref={topRef} data-clarity-mask="true" className="scroll-mt-6 space-y-5">
      <p className="text-sm text-body">
        Completá la declaración jurada de salud de cada integrante con veracidad. Forma parte del contrato de afiliación.
      </p>

      {varias && (
        <div role="tablist" aria-label="Integrantes" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {salud.map((p, i) => {
            const pr = progresoDe(p)
            const seleccionada = i === idx
            const a = acentoDe(i)
            return (
              <button
                key={p.id}
                type="button"
                role="tab"
                aria-selected={seleccionada}
                onClick={() => irAPersona(i)}
                className={`flex shrink-0 items-center gap-2.5 rounded-brand border bg-white py-2 pl-2 pr-3.5 text-left transition-all ${
                  seleccionada ? `${a.border} shadow-sm ring-2 ${a.ring}` : 'border-line opacity-70 hover:opacity-100'
                }`}
              >
                <Avatar nombre={p.nombre} idx={i} completa={pr.completa} />
                {mostrarErrores && !pr.completa && (
                  <span className="order-last h-2 w-2 shrink-0 rounded-full bg-red-500" aria-label="Tiene datos pendientes" />
                )}
                <span className="min-w-0">
                  <span className="block max-w-[140px] truncate text-xs font-bold text-heading">{p.nombre}</span>
                  <span className="block text-[10px] font-medium text-brand-muted">
                    {rolDe(p, i)} · {pr.completa ? 'Completa' : `${pr.respondidas}/${pr.total}`}
                  </span>
                </span>
              </button>
            )
          })}
        </div>
      )}

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={persona.id}
          role={varias ? 'tabpanel' : undefined}
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -24 }}
          transition={{ duration: 0.22 }}
          className={`overflow-hidden rounded-brand-lg border border-t-4 border-line bg-white shadow-sm ${acento.top}`}
        >
          <div className={`flex items-center gap-3 border-b border-line p-5 sm:p-6 ${acento.soft}`}>
            <Avatar nombre={persona.nombre} idx={idx} completa={progreso.completa} size="lg" />
            <div className="min-w-0 flex-1">
              <p className={`text-[10px] font-bold uppercase tracking-widest ${acento.text}`}>
                {rolDe(persona, idx)}
                {varias && ` · Persona ${idx + 1} de ${salud.length}`}
              </p>
              <h3 className="truncate text-base font-bold tracking-tight text-heading">
                Declaración de salud de {persona.nombre}
              </h3>
              <div className="mt-1.5 flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white">
                  <div
                    className={`h-full rounded-full transition-all ${acento.bg}`}
                    style={{ width: `${progreso.total ? (progreso.respondidas / progreso.total) * 100 : 0}%` }}
                  />
                </div>
                <span className="shrink-0 text-[11px] font-semibold text-brand-muted">
                  {progreso.respondidas}/{progreso.total}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-6 p-5 sm:p-6">
            <div className="flex items-start gap-3 rounded-brand-lg border border-brand-border bg-brand-soft p-4 sm:p-5">
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-brand-text" />
              <p className="text-sm leading-relaxed text-body">
                Por favor, completá cada sección. Si tenés antecedentes para declarar, marcá{' '}
                <span className="font-bold text-brand-text">SÍ</span> y respondé las preguntas detalladamente. Si no
                tenés nada que declarar, marcá <span className="font-bold text-brand-text">NO</span> para avanzar más
                rápido.
              </p>
            </div>

            <div className="space-y-3">
              {grupos.map((grupo, gi) => (
                <GrupoSaludCard
                  key={grupo.id}
                  grupo={grupo}
                  numero={gi + 1}
                  persona={persona}
                  estado={estadoGrupo(persona, grupo)}
                  mostrarErrores={mostrarErrores}
                  open={isOpen(groupKey(persona.id, grupo.id))}
                  onToggleOpen={() => toggleGrupoOpen(persona.id, grupo.id)}
                  onToggleGrupo={(v) => handleGrupoToggle(persona.id, grupo, v)}
                  onRespuesta={(preguntaId, v) => setRespuesta(persona.id, grupo, preguntaId, v)}
                  onDetalle={(preguntaId, v) => setDetalle(persona.id, preguntaId, v)}
                />
              ))}
            </div>

            {persona.esMujer && (
              <div className="space-y-4 rounded-brand border border-line p-4 sm:p-5">
                <SectionHeaderIcon
                  icon={<Calendar className="h-4 w-4" />}
                  title="Última Menstruación"
                  subtitle="Información ginecológica obligatoria"
                />

                <div className="space-y-2">
                  <FieldLabelSmall>
                    ¿Corresponde información de última menstruación? <span className="text-red-500">*</span>
                  </FieldLabelSmall>
                  <PillToggle
                    value={persona.menstruacion.corresponde}
                    onChange={(v) => updatePersona(persona.id, { menstruacion: { ...persona.menstruacion, corresponde: v } })}
                    options={[
                      { value: 'si', label: 'Corresponde' },
                      { value: 'no', label: 'No Corresponde' },
                    ]}
                  />
                </div>

                {persona.menstruacion.corresponde === 'si' ? (
                  <div>
                    <FieldLabelSmall>
                      Fecha de Última Menstruación <span className="text-red-500">*</span>
                    </FieldLabelSmall>
                    <FilledInput
                      id={idMenstruacion(persona.id)}
                      invalid={falta(idMenstruacion(persona.id))}
                      type="date"
                      required
                      value={persona.menstruacion.fecha}
                      onChange={(e) => updatePersona(persona.id, { menstruacion: { ...persona.menstruacion, fecha: e.target.value } })}
                    />
                  </div>
                ) : (
                  <div>
                    <FieldLabelSmall>
                      Detalle / Motivo (ej: Menopausia, Histerectomía) <span className="text-red-500">*</span>
                    </FieldLabelSmall>
                    <FilledInput
                      id={idMenstruacion(persona.id)}
                      invalid={falta(idMenstruacion(persona.id))}
                      type="text"
                      required
                      placeholder="Ej: Menopausia desde el año 2020"
                      value={persona.menstruacion.detalle}
                      onChange={(e) => updatePersona(persona.id, { menstruacion: { ...persona.menstruacion, detalle: e.target.value } })}
                    />
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 border-t border-line pt-5 sm:grid-cols-2">
              <div>
                <PField
                  id={idCobertura(persona.id)}
                  invalid={falta(idCobertura(persona.id))}
                  label="Última cobertura médica"
                  placeholder="Ej: OSDE, Swiss Medical, Obra Social..."
                  value={persona.cobertura === 'ninguna' ? '' : persona.cobertura}
                  onChange={(v) => updatePersona(persona.id, { cobertura: v })}
                  disabled={persona.cobertura === 'ninguna'}
                  required={persona.cobertura !== 'ninguna'}
                />
                <label className="mt-1 flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-brand-muted">
                  <input
                    type="checkbox"
                    checked={persona.cobertura === 'ninguna'}
                    onChange={(e) =>
                      updatePersona(persona.id, {
                        cobertura: e.target.checked ? 'ninguna' : '',
                        ...(e.target.checked ? { coberturaFechaDesde: '', coberturaFechaHasta: '', coberturaMotivoBaja: '' } : {}),
                      })
                    }
                    className="h-3.5 w-3.5 accent-brand-cta"
                  />
                  No tuve cobertura médica anterior
                </label>
              </div>
              {persona.cobertura && !sinCoberturaAnterior(persona.cobertura) && (
                <>
                  <PField
                    id={`${idCobertura(persona.id)}-desde`}
                    invalid={falta(`${idCobertura(persona.id)}-desde`)}
                    label="Desde"
                    type="date"
                    required
                    value={persona.coberturaFechaDesde}
                    onChange={(v) => updatePersona(persona.id, { coberturaFechaDesde: v })}
                  />
                  <PField
                    id={`${idCobertura(persona.id)}-hasta`}
                    invalid={falta(`${idCobertura(persona.id)}-hasta`)}
                    label="Hasta"
                    type="date"
                    required
                    value={persona.coberturaFechaHasta}
                    onChange={(v) => updatePersona(persona.id, { coberturaFechaHasta: v })}
                  />
                  <PTextarea
                    label="Motivo de baja"
                    value={persona.coberturaMotivoBaja}
                    onChange={(v) => updatePersona(persona.id, { coberturaMotivoBaja: v })}
                    className="sm:col-span-2"
                  />
                </>
              )}

              <div>
                <FieldLabelSmall>
                  <span className="inline-flex items-center gap-1.5">
                    <UserCheck className="h-3.5 w-3.5" /> Médico de familia o tratante
                  </span>
                </FieldLabelSmall>
                <FilledInput
                  type="text"
                  placeholder="Nombre del médico..."
                  value={persona.medicoTratante}
                  onChange={(e) => updatePersona(persona.id, { medicoTratante: e.target.value })}
                />
              </div>
              <div>
                <FieldLabelSmall>
                  <span className="inline-flex items-center gap-1.5">
                    <Building2 className="h-3.5 w-3.5" /> Instituciones de atención anteriores
                  </span>
                </FieldLabelSmall>
                <FilledInput
                  type="text"
                  placeholder="Hospitales, clínicas, sanatorios..."
                  value={persona.institucionesAnteriores}
                  onChange={(e) => updatePersona(persona.id, { institucionesAnteriores: e.target.value })}
                />
              </div>
              <PTextarea
                label="Datos adicionales"
                value={persona.datosAdicionales}
                onChange={(v) => updatePersona(persona.id, { datosAdicionales: v })}
                className="sm:col-span-2"
              />
            </div>

            {varias && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
                {idx > 0 ? (
                  <button
                    type="button"
                    onClick={() => irAPersona(idx - 1)}
                    className="flex items-center gap-1 text-xs font-bold text-brand-muted transition-colors hover:text-heading"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    {salud[idx - 1].nombre}
                  </button>
                ) : (
                  <span />
                )}
                {idx < salud.length - 1 && (
                  <button
                    type="button"
                    onClick={() => irAPersona(idx + 1)}
                    className={`flex items-center gap-1.5 rounded-brand px-4 py-2.5 text-xs font-bold text-white transition-opacity hover:opacity-90 ${acentoDe(idx + 1).bg}`}
                  >
                    Continuar con {salud[idx + 1].nombre}
                    <ChevronRight className="h-4 w-4" />
                  </button>
                )}
              </div>
            )}
          </div>
        </motion.div>
      </AnimatePresence>

      {varias && pendientes.length > 0 && (
        <p className="text-xs text-brand-muted">
          Para continuar falta completar la declaración de:{' '}
          {pendientes.map((p, i) => (
            <span key={p.id}>
              {i > 0 && ', '}
              <button
                type="button"
                onClick={() => irAPersona(salud.indexOf(p))}
                className="font-semibold text-brand-text underline-offset-2 hover:underline"
              >
                {p.nombre}
              </button>
            </span>
          ))}
          .
        </p>
      )}
    </div>
  )
}

const idGrupo = (personaId: string, grupoId: string) => `salud-${personaId}-grupo-${grupoId}`
const idPregunta = (personaId: string, preguntaId: string) => `salud-${personaId}-${preguntaId}`
const idDetalle = (personaId: string, preguntaId: string) => `salud-${personaId}-${preguntaId}-detalle`
const idMenstruacion = (personaId: string) => `salud-${personaId}-menstruacion`
const idCobertura = (personaId: string) => `salud-${personaId}-cobertura`

/**
 * Pendientes de la DDJJ de una persona, en orden de pantalla. Una sección sin
 * decidir se señala una sola vez (foco en su SÍ/NO); en una sección en SÍ, la
 * primera pregunta sin responder y cada detalle faltante.
 */
function faltantesPersona(p: SaludPersona): CampoFaltante[] {
  const grupo = p.nombre
  const lista: CampoFaltante[] = []
  for (const g of gruposDe(p)) {
    const sinResponder = g.preguntas.filter((q) => p.cuestionario[q.id]?.respuesta == null)
    if (sinResponder.length > 0) {
      const cantidad = sinResponder.length === 1 ? '1 pregunta sin responder' : `${sinResponder.length} preguntas sin responder`
      lista.push(
        estadoGrupo(p, g) === undefined
          ? { id: idGrupo(p.id, g.id), label: `${g.label}: marcá SÍ o NO`, grupo, meta: { personaId: p.id, grupoId: g.id } }
          : {
              id: idPregunta(p.id, sinResponder[0].id),
              label: `${g.label}: ${cantidad}`,
              grupo,
              meta: { personaId: p.id, grupoId: g.id, expandir: '1' },
            },
      )
    }
    for (const q of g.preguntas) {
      const r = p.cuestionario[q.id]
      if (r?.respuesta === true && !r.detalle.trim()) {
        lista.push({
          id: idDetalle(p.id, q.id),
          label: `${g.label}: detalle de «${q.texto}»`,
          grupo,
          meta: { personaId: p.id, grupoId: g.id, expandir: '1' },
        })
      }
    }
  }
  if (p.esMujer) {
    if (p.menstruacion.corresponde === 'si' && !p.menstruacion.fecha) {
      lista.push({ id: idMenstruacion(p.id), label: 'Fecha de última menstruación', grupo, meta: { personaId: p.id } })
    }
    if (p.menstruacion.corresponde === 'no' && !p.menstruacion.detalle.trim()) {
      lista.push({ id: idMenstruacion(p.id), label: 'Motivo (última menstruación)', grupo, meta: { personaId: p.id } })
    }
  }
  if (!p.cobertura) {
    lista.push({ id: idCobertura(p.id), label: 'Última cobertura médica', grupo, meta: { personaId: p.id } })
  } else if (!sinCoberturaAnterior(p.cobertura)) {
    if (!p.coberturaFechaDesde) {
      lista.push({ id: `${idCobertura(p.id)}-desde`, label: 'Cobertura anterior: fecha desde', grupo, meta: { personaId: p.id } })
    }
    if (!p.coberturaFechaHasta) {
      lista.push({ id: `${idCobertura(p.id)}-hasta`, label: 'Cobertura anterior: fecha hasta', grupo, meta: { personaId: p.id } })
    }
  }
  return lista
}

/** Pendientes de la DDJJ de todas las personas. */
export function faltantesSalud(salud: SaludPersona[]): CampoFaltante[] {
  return salud.flatMap(faltantesPersona)
}

function personaSaludCompleta(p: SaludPersona): boolean {
  return faltantesPersona(p).length === 0
}

export function pasoSaludCompleto(salud: SaludPersona[]): boolean {
  return salud.every(personaSaludCompleta)
}

/** Respuestas y datos obligatorios completos de la DDJJ (para el % del borrador). */
export function progresoSalud(salud: SaludPersona[]): { hechos: number; total: number } {
  let hechos = 0
  let total = 0
  for (const p of salud) {
    for (const q of gruposDe(p).flatMap((g) => g.preguntas)) {
      total++
      const r = p.cuestionario[q.id]
      if (r?.respuesta === false || (r?.respuesta === true && r.detalle.trim().length > 0)) hechos++
    }
    total++
    if (p.cobertura && (sinCoberturaAnterior(p.cobertura) || (p.coberturaFechaDesde && p.coberturaFechaHasta))) hechos++
    if (p.esMujer) {
      total++
      if (p.menstruacion.corresponde === 'si' ? p.menstruacion.fecha : p.menstruacion.detalle.trim()) hechos++
    }
  }
  return { hechos, total }
}
