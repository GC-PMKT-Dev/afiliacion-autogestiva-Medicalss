'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import {
  Loader2,
  Plus,
  Trash2,
  Calculator,
  Users,
  Briefcase,
  Check,
  ChevronDown,
  AlertCircle,
  ChevronRight,
} from 'lucide-react'
import { motion, AnimatePresence } from 'motion/react'
import {
  AutogestionShell,
  FieldLabelSmall,
  FilledInput,
  PrimaryButton,
} from '@/components/autogestion/chrome'
import { RequireCliente } from '@/components/autogestion/RequireCliente'
import { ComparativaPlanes } from '@/components/autogestion/landing/comparativa-planes'
import { PLANES, PLAN_DESTACADO } from '@/components/autogestion/landing/content'
import apiCliente from '@/lib/api-cliente'
import { ENDPOINTS } from '@/lib/config'
import { formatCurrency } from '@/lib/format'
import { trackEvent } from '@/lib/analytics'
import { labelConDescuento, useMediosPagoDisponibles, type MedioPagoConDescuento } from '@/lib/medios-pago'
import { obtenerResumenBorrador, type BorradorResumen } from '@/lib/poliza-borrador'
import Link from 'next/link'

type Vinculo = 'pareja/conyuge' | 'hijo/a' | 'familiar a cargo'

const VINCULO_LABELS: Record<Vinculo, string> = {
  'pareja/conyuge': 'Cónyuge',
  'hijo/a': 'Hijo/a',
  'familiar a cargo': 'Familiar',
}

const CATEGORIAS_MONOTRIBUTO = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'A exento', 'B exento']

interface FamiliarForm {
  vinculo: Vinculo
  nombre: string
  edad: string
}

interface DetalleIntegrante {
  persona: string
  vinculo: string
  edad: number
  precio_final: number
}

interface CotizacionPlan {
  cotizacion_id: number
  plan_nombre: string
  /** Precio de lista del plan (suma de precio_base), sin ningún descuento. */
  total_bruto: number
  total_descuento_aporte: number
  total_descuento_promocion: number
  /** Ya con la bonificación por medio de pago aplicada. */
  total_final: number
  /** Fracción aplicada por medio de pago (0.45 = 45%). */
  descuento_medio_pago: number
  detalles: DetalleIntegrante[]
}

// Normaliza tanto el resultado de POST /cotizar como las filas de GET
// /cotizaciones (ahí el id viene como `id` y los DECIMAL de MySQL como string).
function toCotizacionPlan(c: any): CotizacionPlan {
  return {
    cotizacion_id: c.cotizacion_id ?? c.id,
    plan_nombre: c.plan_nombre,
    total_bruto: Number(c.total_bruto) || 0,
    total_descuento_aporte: Number(c.total_descuento_aporte) || 0,
    total_descuento_promocion: Number(c.total_descuento_promocion) || 0,
    total_final: Number(c.total_final) || 0,
    descuento_medio_pago: Number(c.descuento_medio_pago) || 0,
    detalles: (c.detalles ?? []).map((d: any) => ({
      persona: d.persona,
      vinculo: d.vinculo,
      edad: d.edad,
      precio_final: Number(d.precio_final),
    })),
  }
}

/**
 * Desglose de la card: lista → aportes / promo → bonificación af. online → total.
 * La bonificación se calcula contra lo persistido (base antes del medio de pago
 * menos total_final), así los montos cierran al centavo con el total.
 */
function desglosePrecio(plan: CotizacionPlan) {
  const lista = plan.total_bruto
  // Igual que cotizarLead / Cober Flow: el aporte se topea en el valor de lista.
  const aportes = Math.max(0, Math.min(plan.total_descuento_aporte, lista))
  const promocion = plan.total_descuento_promocion
  const base = Math.max(0, lista - aportes - promocion)
  const bonificacion = Math.max(0, Math.round((base - plan.total_final) * 100) / 100)
  return {
    lista,
    aportes,
    promocion,
    bonificacion,
    porcentaje: Math.round(plan.descuento_medio_pago * 100),
    conDescuento: lista > plan.total_final,
  }
}

interface DatosForm {
  edad: string
  tipo_afiliacion_id: string
  sueldo_bruto: string
  categoria_monotributo: string
  medio_pago: string
}

const emptyDatos: DatosForm = {
  edad: '',
  tipo_afiliacion_id: '1',
  sueldo_bruto: '',
  categoria_monotributo: '',
  medio_pago: '',
}

const TIPO_AFILIACION_OPTS = [
  { value: '1', label: 'Particular' },
  { value: '2', label: 'Rel. Dep.' },
  { value: '3', label: 'Monotributo' },
]

function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: string }[]
}) {
  return (
    <div className="grid grid-cols-3 gap-1 rounded-brand bg-surface-1 p-1">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={`rounded-[6px] py-1.5 text-[9px] font-bold uppercase tracking-tight transition-all ${
            value === opt.value
              ? 'bg-white text-brand shadow-sm'
              : 'text-brand-muted hover:text-ink'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  )
}

function FamiliaresEditor({
  familiares,
  onChange,
}: {
  familiares: FamiliarForm[]
  onChange: (familiares: FamiliarForm[]) => void
}) {
  const agregar = () => onChange([...familiares, { vinculo: 'hijo/a', nombre: '', edad: '' }])
  const quitar = (idx: number) => onChange(familiares.filter((_, i) => i !== idx))
  const actualizar = (idx: number, patch: Partial<FamiliarForm>) =>
    onChange(familiares.map((f, i) => (i === idx ? { ...f, ...patch } : f)))

  return (
    <section>
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-brand" />
          <h2 className="text-lg font-semibold tracking-tight text-heading">Grupo familiar</h2>
        </div>
        <button
          type="button"
          onClick={agregar}
          className="flex items-center gap-1.5 text-sm font-medium text-brand-text transition-colors hover:text-brand"
        >
          <Plus className="h-4 w-4" />
          Agregar
        </button>
      </div>

      <div className="space-y-3">
        <AnimatePresence mode="popLayout">
          {familiares.map((familiar, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="flex flex-col gap-3 rounded-brand border border-line bg-white p-4 shadow-sm"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-bold text-brand-text">
                  {idx + 1}
                </div>
                <div className="flex-1">
                  <FieldLabelSmall>Nombre</FieldLabelSmall>
                  <input
                    value={familiar.nombre}
                    onChange={(e) => actualizar(idx, { nombre: e.target.value })}
                    placeholder="Nombre"
                    className="w-full bg-transparent text-sm font-medium text-ink focus:outline-none"
                    required
                  />
                </div>
                <div className="w-16">
                  <FieldLabelSmall>Edad</FieldLabelSmall>
                  <input
                    type="number"
                    min={0}
                    max={120}
                    value={familiar.edad}
                    onChange={(e) => actualizar(idx, { edad: e.target.value })}
                    placeholder="0"
                    className="w-full bg-transparent text-sm font-medium text-ink focus:outline-none"
                    required
                  />
                </div>
                <button
                  type="button"
                  onClick={() => quitar(idx)}
                  className="p-1.5 text-brand-muted/50 transition-colors hover:text-red-500"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1 rounded-brand bg-surface-1 p-1">
                {(Object.keys(VINCULO_LABELS) as Vinculo[]).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => actualizar(idx, { vinculo: v })}
                    className={`rounded-[6px] py-1.5 text-[9px] font-bold uppercase tracking-wider transition-all ${
                      familiar.vinculo === v
                        ? 'bg-brand text-white shadow-sm'
                        : 'text-brand-muted hover:bg-brand-soft'
                    }`}
                  >
                    {VINCULO_LABELS[v]}
                  </button>
                ))}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
        {familiares.length === 0 && (
          <p className="text-sm text-brand-muted">Sin familiares agregados (cobertura individual).</p>
        )}
      </div>
    </section>
  )
}

function DatosFormulario({
  datos,
  setDatos,
  familiares,
  setFamiliares,
  onSubmit,
  loading,
  mediosPago,
  cargandoMedios,
}: {
  datos: DatosForm
  setDatos: (d: DatosForm) => void
  familiares: FamiliarForm[]
  setFamiliares: (f: FamiliarForm[]) => void
  onSubmit: (e: React.FormEvent) => void
  loading: boolean
  mediosPago: MedioPagoConDescuento[]
  cargandoMedios: boolean
}) {
  return (
    <form onSubmit={onSubmit} className="space-y-8">
      <section>
        <div className="mb-4 flex items-center gap-2">
          <Briefcase className="h-5 w-5 text-brand" />
          <h2 className="text-lg font-semibold tracking-tight text-heading">Tu situación</h2>
        </div>
        <div className="space-y-4 rounded-brand border border-line bg-white p-4 shadow-sm">
          <div>
            <FieldLabelSmall>Tu edad</FieldLabelSmall>
            <FilledInput
              type="number"
              min={0}
              max={120}
              value={datos.edad}
              onChange={(e) => setDatos({ ...datos, edad: e.target.value })}
              required
            />
          </div>
          <div>
            <FieldLabelSmall>Tipo de contratación</FieldLabelSmall>
            <SegmentedControl
              value={datos.tipo_afiliacion_id}
              onChange={(v) => setDatos({ ...datos, tipo_afiliacion_id: v })}
              options={TIPO_AFILIACION_OPTS}
            />
          </div>

          {datos.tipo_afiliacion_id === '2' && (
            <div className="rounded-brand border border-line bg-surface-1 p-3">
              <span className="mb-1 block text-[9px] font-bold uppercase tracking-wider text-brand-muted">
                Sueldo bruto
              </span>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-medium text-body">
                  $
                </span>
                <input
                  type="number"
                  min={0}
                  value={datos.sueldo_bruto}
                  onChange={(e) => setDatos({ ...datos, sueldo_bruto: e.target.value })}
                  className="w-full rounded-[6px] border border-line bg-white py-1.5 pl-6 pr-3 text-xs font-medium text-ink focus:outline-none focus:ring-2 focus:ring-brand/15"
                  required
                />
              </div>
            </div>
          )}

          {datos.tipo_afiliacion_id === '3' && (
            <div className="rounded-brand border border-brand-border bg-brand-soft p-3">
              <span className="mb-1 block text-[9px] font-bold uppercase tracking-wider text-brand-text/70">
                Categoría de monotributo
              </span>
              <select
                value={datos.categoria_monotributo}
                onChange={(e) => setDatos({ ...datos, categoria_monotributo: e.target.value })}
                className="w-full appearance-none rounded-[6px] border border-brand-border bg-white px-2 py-1.5 text-xs font-medium text-ink focus:outline-none focus:ring-2 focus:ring-brand/15"
                required
              >
                <option value="">Seleccioná una categoría</option>
                {CATEGORIAS_MONOTRIBUTO.map((cat) => (
                  <option key={cat} value={cat}>
                    Cat. {cat}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <FieldLabelSmall>Medio de pago</FieldLabelSmall>
            <select
              value={datos.medio_pago}
              onChange={(e) => setDatos({ ...datos, medio_pago: e.target.value })}
              required
              disabled={cargandoMedios}
              className="w-full appearance-none rounded-brand border border-line bg-surface-1 px-4 py-3 text-sm font-medium text-ink transition-all focus:border-brand/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/15 disabled:opacity-60"
            >
              <option value="">{cargandoMedios ? 'Cargando medios de pago…' : 'Elegí cómo vas a pagar'}</option>
              {mediosPago.map((m) => (
                <option key={m.value} value={m.value}>
                  {labelConDescuento(m)}
                </option>
              ))}
            </select>
            <p className="mt-1 text-[11px] text-brand-muted">
              {!cargandoMedios && mediosPago.length === 0
                ? 'No hay medios de pago disponibles en este momento.'
                : 'El descuento se aplica sobre la cuota de todos los planes.'}
            </p>
          </div>
        </div>
      </section>

      <FamiliaresEditor familiares={familiares} onChange={setFamiliares} />

      <PrimaryButton type="submit" disabled={loading || !datos.medio_pago}>
        {loading && <Loader2 className="size-4 animate-spin" />}
        {loading ? 'Cotizando...' : 'Ver planes disponibles'}
      </PrimaryButton>
    </form>
  )
}

function FilaPrecio({
  label,
  destacado,
  children,
}: {
  label: string
  destacado?: boolean
  children: React.ReactNode
}) {
  return (
    <div className="flex justify-between gap-3">
      <span className={destacado ? 'font-semibold text-brand-text' : 'font-medium text-brand-muted'}>{label}</span>
      <span className={destacado ? 'font-bold text-brand-text' : 'font-semibold text-body'}>{children}</span>
    </div>
  )
}

function PlanCard({ plan, destacado }: { plan: CotizacionPlan; destacado: boolean }) {
  const router = useRouter()
  const [detalleAbierto, setDetalleAbierto] = useState(false)
  // Cartilla del plan (features + subtítulo), matcheada por nombre contra el
  // catálogo del landing. Trae "qué incluye" al momento de mayor intención.
  const info = PLANES.find((p) => p.name === plan.plan_nombre)
  const precio = desglosePrecio(plan)
  // Ids por plan: en la analítica (y en el mapa visual) cada «Elegir plan» y cada
  // tarjeta cuentan por separado, aunque el texto del botón sea el mismo.
  const idPlan = plan.plan_nombre.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'plan'
  const elegir = () => {
    trackEvent('plan_elegido', { plan: plan.plan_nombre, precio: plan.total_final })
    router.push(`/autogestion/poliza?cotizacion_id=${plan.cotizacion_id}`)
  }

  return (
    <motion.div
      layout
      data-mapa={`plan-${idPlan}`}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative overflow-hidden rounded-brand-lg border border-line bg-white p-6 shadow-sm"
    >
      {destacado && (
        <div className="absolute right-0 top-0">
          <div className="rounded-bl-2xl bg-brand px-4 py-1.5 text-[10px] font-bold uppercase tracking-widest text-white shadow-sm">
            Más elegido
          </div>
        </div>
      )}
      <div className="mb-4 flex items-center justify-between gap-4">
        <div>
          <h3 className="text-2xl font-extrabold tracking-[-0.02em] text-ink">{plan.plan_nombre}</h3>
          {info?.sub && <p className="mt-0.5 text-xs font-medium text-brand-muted">{info.sub}</p>}
          <p className="mt-1 text-xs font-medium uppercase tracking-widest text-brand-muted">
            {plan.detalles.length} integrante{plan.detalles.length !== 1 ? 's' : ''}
          </p>
        </div>
        <div className="shrink-0 text-right">
          {precio.conDescuento && (
            <div className="text-sm font-semibold text-brand-muted line-through decoration-brand-muted/70">
              {formatCurrency(precio.lista)}
            </div>
          )}
          <div className="text-2xl font-extrabold tracking-[-0.02em] text-heading sm:text-3xl">
            {formatCurrency(plan.total_final)}
          </div>
          <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-brand-muted/70">
            Final por mes
          </p>
        </div>
      </div>

      <div className="mb-4 h-px w-full bg-line" />

      <div className="space-y-2">
        {plan.detalles.map((d, i) => (
          <div key={i} className="flex justify-between text-xs">
            <span className="font-medium text-brand-muted">
              {d.persona} ({d.vinculo === 'Titular' ? 'titular' : d.vinculo}, {d.edad} años)
            </span>
            <span className="font-bold text-body">{formatCurrency(d.precio_final)}</span>
          </div>
        ))}
      </div>

      {precio.conDescuento && (
        <div className="mt-4 rounded-brand bg-surface-1 px-3 py-2.5 text-xs">
          <div className="space-y-1.5">
            <FilaPrecio label="Precio de lista">
              <span className="line-through decoration-brand-muted/70">{formatCurrency(precio.lista)}</span>
            </FilaPrecio>
            {precio.aportes > 0 && (
              <FilaPrecio label="Aportes Titular/Cónyuge">-{formatCurrency(precio.aportes)}</FilaPrecio>
            )}
            {precio.promocion !== 0 && (
              <FilaPrecio label="Promoción">
                {precio.promocion > 0 ? '-' : '+'}
                {formatCurrency(Math.abs(precio.promocion))}
              </FilaPrecio>
            )}
            {precio.bonificacion > 0 && (
              <FilaPrecio label={`Bonificación af. online ${precio.porcentaje}%`} destacado>
                -{formatCurrency(precio.bonificacion)}
              </FilaPrecio>
            )}
          </div>
          <div className="mt-2 flex justify-between border-t border-line pt-2 text-sm font-extrabold text-heading">
            <span>Total mes</span>
            <span>{formatCurrency(plan.total_final)}</span>
          </div>
        </div>
      )}

      {info && (
        <>
          <button
            type="button"
            id={`detalle-plan-${idPlan}`}
            onClick={() => setDetalleAbierto((v) => !v)}
            aria-expanded={detalleAbierto}
            className="mt-4 flex items-center gap-1 text-xs font-bold text-brand-text transition-colors hover:text-brand"
          >
            {detalleAbierto ? 'Ocultar detalle' : 'Ver qué incluye'}
            <ChevronDown
              className={`h-4 w-4 transition-transform ${detalleAbierto ? 'rotate-180' : ''}`}
            />
          </button>
          <AnimatePresence initial={false}>
            {detalleAbierto && (
              <motion.ul
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="mt-3 space-y-1.5 overflow-hidden border-t border-line-soft pt-3"
              >
                {info.features.map((f) => (
                  <li
                    key={f}
                    className="flex items-start gap-2 text-[13px] leading-snug text-ink-2"
                  >
                    <Check className="mt-px h-3.5 w-3.5 shrink-0 text-brand" />
                    {f}
                  </li>
                ))}
              </motion.ul>
            )}
          </AnimatePresence>
        </>
      )}

      <div className="mt-5 flex items-center justify-end">
        <PrimaryButton type="button" id={`elegir-plan-${idPlan}`} onClick={elegir} className="w-auto px-6">
          Elegir plan <ChevronRight className="h-4 w-4" />
        </PrimaryButton>
      </div>
    </motion.div>
  )
}

function ResultadosPanel({ resultados }: { resultados: CotizacionPlan[] }) {
  const ordenados = [...resultados].sort((a, b) => a.total_final - b.total_final)

  return (
    <div className="space-y-4">
      <AnimatePresence mode="popLayout">
        {ordenados.map((plan) => (
          <PlanCard
            key={plan.plan_nombre}
            plan={plan}
            destacado={PLAN_DESTACADO != null && plan.plan_nombre === PLAN_DESTACADO}
          />
        ))}
      </AnimatePresence>

      <ComparativaPlanes className="pt-2" summary="Comparar todos los planes" />
    </div>
  )
}

function EmptyResultados() {
  return (
    <div className="flex h-full flex-col items-center justify-center rounded-brand-lg border border-dashed border-line bg-white p-12 text-center">
      <Calculator className="mx-auto mb-4 h-10 w-10 text-brand/20" />
      <h3 className="text-lg font-semibold text-brand-muted">Todavía no hay cotización</h3>
      <p className="mx-auto mt-2 max-w-[260px] text-sm text-brand-muted">
        Completá tus datos para ver los planes disponibles.
      </p>
    </div>
  )
}

function CotizadorContent() {
  const [cargandoInicial, setCargandoInicial] = useState(true)
  const [datos, setDatos] = useState<DatosForm>(emptyDatos)
  const [familiares, setFamiliares] = useState<FamiliarForm[]>([])
  const [resultados, setResultados] = useState<CotizacionPlan[]>([])
  const [fueraDeEdad, setFueraDeEdad] = useState(false)
  const [loading, setLoading] = useState(false)
  const { medios: mediosPago, cargando: cargandoMedios } = useMediosPagoDisponibles()

  // Solicitud empezada y sin enviar: se avisa cuánto lleva y se ofrece seguir.
  const [borrador, setBorrador] = useState<BorradorResumen | null>(null)
  useEffect(() => {
    obtenerResumenBorrador().then(setBorrador).catch(() => {})
  }, [])
  const maxDescuento = Math.round(Math.max(0, ...mediosPago.map((m) => m.descuento)) * 100)

  // Si la cotización previa usó un medio cuya promo ya no está activa, se
  // limpia: hay que elegir uno de los vigentes antes de recotizar.
  useEffect(() => {
    if (cargandoMedios || !datos.medio_pago) return
    if (!mediosPago.some((m) => m.value === datos.medio_pago)) setDatos((d) => ({ ...d, medio_pago: '' }))
  }, [cargandoMedios, mediosPago, datos.medio_pago])

  useEffect(() => {
    // Precarga el formulario con la última cotización guardada en el prospecto
    // (si la hizo antes): así alguien que retoma no ve el form en blanco aunque
    // a la derecha ya le aparezcan sus planes previos.
    apiCliente
      .get(`${ENDPOINTS.CLIENTES}/me`)
      .then(({ data }) => {
        const p = data?.prospecto
        if (!p) return
        setDatos((d) => ({
          ...d,
          edad: p.edad != null ? String(p.edad) : d.edad,
          tipo_afiliacion_id: p.tipo_afiliacion_id != null ? String(p.tipo_afiliacion_id) : d.tipo_afiliacion_id,
          sueldo_bruto: p.sueldo_bruto != null ? String(p.sueldo_bruto) : d.sueldo_bruto,
          categoria_monotributo: p.categoria_monotributo ?? d.categoria_monotributo,
        }))
        if (Array.isArray(p.familiares) && p.familiares.length > 0) {
          setFamiliares(
            p.familiares.map((f: any) => ({
              vinculo: f.vinculo,
              nombre: f.nombre,
              edad: f.edad != null ? String(f.edad) : '',
            })),
          )
        }
      })
      .catch(() => {})

    apiCliente
      .get(`${ENDPOINTS.CLIENTES}/cotizaciones`)
      .then(({ data }) => {
        if (Array.isArray(data) && data.length > 0) {
          if (data[0]?.medio_pago) setDatos((d) => ({ ...d, medio_pago: data[0].medio_pago }))
          setResultados(data.map(toCotizacionPlan))
          // Llegó con cotizaciones guardadas: cuenta como "Cotizó" en el embudo.
          trackEvent('cotizacion_retomada', { planes: data.length })
        }
      })
      .catch(() => {})
      .finally(() => setCargandoInicial(false))
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setFueraDeEdad(false)
    try {
      const { data } = await apiCliente.post(`${ENDPOINTS.CLIENTES}/cotizar`, {
        edad: datos.edad,
        tipo_afiliacion_id: datos.tipo_afiliacion_id,
        sueldo_bruto: datos.tipo_afiliacion_id === '2' ? datos.sueldo_bruto : undefined,
        categoria_monotributo: datos.tipo_afiliacion_id === '3' ? datos.categoria_monotributo : undefined,
        medio_pago: datos.medio_pago,
        familiares: familiares.map((f) => ({ vinculo: f.vinculo, nombre: f.nombre, edad: f.edad })),
      })

      if (data.code === 'FUERA_DE_EDAD') {
        setFueraDeEdad(true)
        trackEvent('cotizacion_generada', { fuera_de_edad: true })
        return
      }

      setResultados(Array.isArray(data.resultados) ? data.resultados.map(toCotizacionPlan) : [])
      // Recotizar regenera las cotizaciones: el aviso del borrador puede cambiar.
      obtenerResumenBorrador().then(setBorrador).catch(() => {})
      trackEvent('cotizacion_generada', { planes: Array.isArray(data.resultados) ? data.resultados.length : 0 })
    } catch (error: any) {
      const data = error.response?.data
      trackEvent('cotizacion_error', {
        motivo: Array.isArray(data?.errores) && data.errores.length > 0 ? 'validacion' : data?.code || error.response?.status || 'red',
      })
      if (Array.isArray(data?.errores) && data.errores.length > 0) {
        data.errores.forEach((err: string) => toast.error('Error de validación', { description: err }))
      } else {
        toast.error('Error', { description: data?.message ?? 'No pudimos generar la cotización.' })
      }
    } finally {
      setLoading(false)
    }
  }

  if (fueraDeEdad) {
    return (
      <AutogestionShell step={3}>
        <div className="mx-auto max-w-lg rounded-brand-lg border border-dashed border-line bg-white p-12 text-center">
          <AlertCircle className="mx-auto mb-4 h-10 w-10 text-brand/20" />
          <h3 className="text-lg font-semibold text-heading">
            Por el momento no podemos cotizar online
          </h3>
          <p className="mx-auto mt-2 max-w-[320px] text-sm text-brand-muted">
            Para tu rango de edad, un asesor se va a contactar con vos a la brevedad.
          </p>
        </div>
      </AutogestionShell>
    )
  }

  return (
    <AutogestionShell step={3}>
      {borrador && (
        <div className="mb-6 flex flex-col gap-3 rounded-brand-lg border border-brand-border bg-brand-soft p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-brand-text">
              Tenés una solicitud en curso · {Math.max(0, Math.min(100, borrador.progreso))}% completada
            </p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white">
              <div
                className="h-full rounded-full bg-brand"
                style={{ width: `${Math.max(0, Math.min(100, borrador.progreso))}%` }}
              />
            </div>
            {!borrador.cotizacion_id && (
              <p className="mt-1.5 text-xs text-body">Tus datos y fotos están guardados: elegí un plan para seguir.</p>
            )}
          </div>
          {borrador.cotizacion_id && (
            <Link
              href={`/autogestion/poliza?cotizacion_id=${borrador.cotizacion_id}`}
              className="shrink-0 rounded-brand bg-brand px-4 py-2.5 text-center text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-brand-cta"
            >
              Continuar solicitud
            </Link>
          )}
        </div>
      )}

      <div className="mb-8 space-y-2">
        <h2 className="text-2xl font-extrabold tracking-[-0.02em] text-heading">Cotizá tu plan</h2>
        {maxDescuento > 0 && (
          <p className="text-sm text-body">
            Al hacerlo a través de este canal recibís hasta {maxDescuento}% de ahorro en tu cuota.
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-5">
          <DatosFormulario
            datos={datos}
            setDatos={setDatos}
            familiares={familiares}
            setFamiliares={setFamiliares}
            onSubmit={handleSubmit}
            loading={loading}
            mediosPago={mediosPago}
            cargandoMedios={cargandoMedios}
          />
        </div>

        <div className="lg:col-span-7">
          <div className="mb-6 flex items-center gap-2">
            <Calculator className="h-5 w-5 text-brand" />
            <h2 className="text-xl font-semibold tracking-tight text-heading">Planes disponibles para vos</h2>
          </div>
          {cargandoInicial ? (
            <div className="flex h-64 items-center justify-center rounded-brand-lg border border-dashed border-line bg-white">
              <Loader2 className="size-6 animate-spin text-brand/40" />
            </div>
          ) : resultados.length > 0 ? (
            <ResultadosPanel resultados={resultados} />
          ) : (
            <EmptyResultados />
          )}
        </div>
      </div>
    </AutogestionShell>
  )
}

export default function CotizadorPage() {
  return (
    <RequireCliente step={3}>
      <CotizadorContent />
    </RequireCliente>
  )
}
