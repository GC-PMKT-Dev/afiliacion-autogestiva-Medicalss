'use client'

import { motion } from 'motion/react'
import { CheckCircle2, ChevronRight, ClipboardCheck, ExternalLink, Loader2, User, Wallet } from 'lucide-react'
import { SectionCard, SectionHeaderIcon } from '@/components/autogestion/chrome'
import { formatCurrency } from '@/lib/format'
import { MEDIOS_PAGO } from '@/lib/medios-pago'
import type { DatosPersonales, IntegranteForm } from './types'
import { useFocoCampo, type SolicitudFoco } from './faltantes'

/** id de la casilla de términos (la página la señala si falta aceptarlos). */
export const ID_TERMINOS = 'resumen-terminos'

const formaPagoLabel = (v: string) => MEDIOS_PAGO.find((m) => m.value === v)?.label || v || '—'

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between border-b border-line py-2 text-sm last:border-0">
      <span className="text-brand-muted">{label}</span>
      <span className="font-medium text-ink">{value}</span>
    </div>
  )
}

export function PasoResumen({
  datosPersonales,
  integrantes,
  planNombre,
  totalFinal,
  terminosAceptados,
  onChangeTerminos,
  onRevisar,
  onVerTerminos,
  abriendoTerminos = false,
  mostrarErrores = false,
  foco,
}: {
  datosPersonales: DatosPersonales
  integrantes: IntegranteForm[]
  planNombre: string
  totalFinal: number
  terminosAceptados: boolean
  onChangeTerminos: (v: boolean) => void
  /** Abre la revisión de todos los datos cargados. */
  onRevisar: () => void
  /** Abre la página de términos y condiciones (pestaña nueva). */
  onVerTerminos: () => void
  abriendoTerminos?: boolean
  /** Se intentó generar sin aceptar los términos. */
  mostrarErrores?: boolean
  /** Campo al que llevar el foco (lo pide la página). */
  foco?: SolicitudFoco | null
}) {
  const faltaTerminos = mostrarErrores && !terminosAceptados
  useFocoCampo(foco, () => {})
  return (
    <div className="space-y-5">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="rounded-brand-lg border border-line bg-white p-6 text-center shadow-sm"
      >
        <CheckCircle2 className="mx-auto mb-3 h-10 w-10 text-brand" />
        <h2 className="text-xl font-bold tracking-tight text-heading">Revisá tu solicitud</h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-body">
          Antes de enviarla te mostramos todos tus datos para que confirmes que son correctos.
        </p>
      </motion.div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <SectionCard>
          <SectionHeaderIcon icon={<Wallet className="h-4 w-4" />} title="Plan" />
          <Row label="Plan seleccionado" value={planNombre} />
          <Row label="Total mensual" value={formatCurrency(totalFinal)} />
          <Row label="Forma de pago" value={formaPagoLabel(datosPersonales.forma_pago)} />
        </SectionCard>

        {/* Nombre y DNI no se graban en Clarity. `grid`: la tarjeta sigue estirándose a la altura de la fila. */}
        <div data-clarity-mask="true" className="grid">
          <SectionCard>
            <SectionHeaderIcon icon={<User className="h-4 w-4" />} title="Titular" />
            <Row label="Nombre" value={`${datosPersonales.nombre} ${datosPersonales.apellido}`} />
            <Row label="DNI" value={datosPersonales.dni} />
            {/* El titular también es integrante del grupo familiar. */}
            <Row label="Integrantes del grupo familiar" value={String(integrantes.length + 1)} />
          </SectionCard>
        </div>
      </div>

      <div className="flex flex-col gap-4 rounded-brand-lg border border-brand-border bg-brand-soft p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-white text-brand-text">
            <ClipboardCheck className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-semibold text-heading">Revisá todo lo que cargaste</p>
            <p className="mt-0.5 text-sm text-body">
              Tus datos, el grupo familiar, la documentación y la declaración jurada de salud, en un solo lugar.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onRevisar}
          className="flex shrink-0 items-center justify-center gap-1.5 rounded-brand border border-brand-border bg-white px-4 py-3 text-xs font-bold uppercase tracking-wider text-brand-text transition-colors hover:border-brand hover:bg-brand hover:text-white"
        >
          Ver todos mis datos
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <div
        className={`rounded-brand-lg border bg-white p-6 shadow-sm ${faltaTerminos ? 'border-red-300 ring-1 ring-red-200' : 'border-line'}`}
      >
        <label className="flex cursor-pointer items-start gap-4">
          <input
            id={ID_TERMINOS}
            aria-invalid={faltaTerminos || undefined}
            type="checkbox"
            checked={terminosAceptados}
            onChange={(e) => onChangeTerminos(e.target.checked)}
            className="mt-0.5 h-6 w-6 shrink-0 accent-brand-cta"
          />
          <span className="text-sm text-ink">
            <span className="font-semibold">
              Confirmo que revisé todos los datos y acepto los{' '}
              <button
                type="button"
                onClick={(e) => {
                  // Dentro del <label>: que el clic no marque la casilla.
                  e.preventDefault()
                  onVerTerminos()
                }}
                disabled={abriendoTerminos}
                className="inline-flex items-center gap-1 font-bold text-brand-text underline underline-offset-2 hover:text-brand disabled:opacity-60"
              >
                términos y condiciones
                {abriendoTerminos ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ExternalLink className="h-3.5 w-3.5" />
                )}
              </button>{' '}
              de la afiliación.
            </span>
            <br />
            {faltaTerminos ? (
              <span className="font-medium text-red-600">
                Tenés que aceptar los términos y condiciones para generar tu solicitud.
              </span>
            ) : (
              <span className="text-brand-muted">
                Los términos se abren en una pestaña nueva, así no perdés nada de lo que cargaste.
              </span>
            )}
          </span>
        </label>
      </div>
    </div>
  )
}
