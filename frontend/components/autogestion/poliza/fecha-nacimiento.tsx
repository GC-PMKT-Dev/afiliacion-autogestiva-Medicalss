'use client'

import { PField } from './fields'

// La edad de cada persona viene del cotizador y es la fuente de verdad (el
// precio se calculó con ella). La fecha de nacimiento NO la modifica: sólo se
// acepta una fecha coherente con esa edad. Compartido por titular e integrantes.

const FECHA_COMPLETA = /^\d{4}-\d{2}-\d{2}$/

const fmtFecha = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

const fmtDDMMAAAA = (iso: string) => iso.split('-').reverse().join('/')

/**
 * Rango de fechas de nacimiento válido para una edad dada. Ej: edad 22, hoy
 * 03/09/2026 → [04/09/2003, 03/09/2004]. Edad 0 (bebé) es válida.
 */
export function rangoFechaNac(edadStr: string): { min: string; max: string } {
  if (!/^\d+$/.test(String(edadStr ?? '').trim())) return { min: '', max: '' }
  const e = parseInt(edadStr, 10)
  const hoy = new Date()
  const max = new Date(hoy.getFullYear() - e, hoy.getMonth(), hoy.getDate())
  const min = new Date(hoy.getFullYear() - e - 1, hoy.getMonth(), hoy.getDate() + 1)
  return { min: fmtFecha(min), max: fmtFecha(max) }
}

export function fechaNacCoincideEdad(fecha: string, edad: string): boolean {
  if (!FECHA_COMPLETA.test(fecha)) return false
  const { min, max } = rangoFechaNac(edad)
  if (!min || !max) return true // sin edad de referencia, no se valida el rango
  return fecha >= min && fecha <= max
}

/** Input de fecha acotado al rango de la edad cotizada, con ayuda y error. */
export function FechaNacimientoField({
  value,
  edad,
  onChange,
  id,
  invalid,
}: {
  value: string
  /** Edad cotizada; vacía = sin rango (se acepta cualquier fecha completa). */
  edad: string
  onChange: (v: string) => void
  id?: string
  /** Obligatorio sin completar (se marca al intentar avanzar). */
  invalid?: boolean
}) {
  const rango = rangoFechaNac(edad)
  return (
    <div>
      <PField
        id={id}
        invalid={invalid}
        label="Fecha de nacimiento"
        type="date"
        value={value}
        onChange={onChange}
        min={rango.min || undefined}
        max={rango.max || undefined}
        required
        error={
          value && !fechaNacCoincideEdad(value, edad)
            ? `Debe coincidir con la edad de la cotización (${edad} ${edad === '1' ? 'año' : 'años'}).`
            : undefined
        }
      />
      {rango.min && (
        <p className="mt-1 text-[11px] text-brand-muted">
          Según la edad cotizada ({edad} {edad === '1' ? 'año' : 'años'}): entre {fmtDDMMAAAA(rango.min)} y{' '}
          {fmtDDMMAAAA(rango.max)}.
        </p>
      )}
    </div>
  )
}
