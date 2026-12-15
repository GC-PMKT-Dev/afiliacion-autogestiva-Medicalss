'use client'

import { FieldLabelSmall } from '@/components/autogestion/chrome'

// CUIL de titular e integrantes: los 8 dígitos del medio salen del DNI y quedan
// bloqueados; el prefijo (2 primeros) y el verificador (último) arrancan vacíos
// y los completa la persona — no se infieren del sexo, porque para algunos DNI
// el real es otro. Formato guardado: "PP-DDDDDDDD-V".

const CUIL_PESOS = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2]
const CUIL_PREFIJOS_VALIDOS = [20, 23, 24, 27, 30, 33, 34]

/**
 * Misma validación que el backend (clientesController.cuilValido): prefijo
 * habilitado + dígito verificador módulo 11.
 */
export function cuilValido(cuil: string): boolean {
  const d = (cuil || '').replace(/\D/g, '')
  if (d.length !== 11 || !CUIL_PREFIJOS_VALIDOS.includes(Number(d.slice(0, 2)))) return false
  let suma = 0
  for (let i = 0; i < 10; i++) suma += Number(d[i]) * CUIL_PESOS[i]
  let dv = 11 - (suma % 11)
  if (dv === 11) dv = 0
  return dv !== 10 && dv === Number(d[10])
}

/** Las 3 partes cargadas (sin validar el verificador). */
export function cuilFormado(cuil: string): boolean {
  const [p = '', m = '', d = ''] = (cuil || '').split('-')
  return /^\d{2}$/.test(p) && /^\d{8}$/.test(m) && /^\d$/.test(d)
}

const dni8De = (dni: string) => dni.replace(/\D/g, '').padStart(8, '0').slice(-8)

/**
 * Reescribe el medio del CUIL con el DNI actual, conservando prefijo y
 * verificador cargados. Sin nada cargado devuelve '' (el medio se muestra
 * igual desde el DNI).
 */
export function sincronizarCuilConDni(cuil: string, dni: string): string {
  if (!cuil) return ''
  const [p = '', , d = ''] = cuil.split('-')
  return `${p}-${dni8De(dni)}-${d}`
}

export function CuilEditable({
  dni,
  cuil,
  onChange,
  id,
  invalid,
}: {
  dni: string
  cuil: string
  onChange: (v: string) => void
  /** id del input del prefijo (recibe el foco cuando falta el CUIL). */
  id?: string
  /** Obligatorio sin completar (se marca al intentar avanzar). */
  invalid?: boolean
}) {
  const [p = '', , d = ''] = (cuil || '').split('-')
  const medio = dni8De(dni)
  const emit = (nuevoP: string, nuevoD: string) =>
    onChange(`${nuevoP.replace(/\D/g, '').slice(0, 2)}-${medio}-${nuevoD.replace(/\D/g, '').slice(0, 1)}`)
  const invalido = cuilFormado(cuil) && !cuilValido(cuil)
  const marcar = invalid || invalido
  const bordes = marcar
    ? 'border-red-400 bg-red-50 focus:border-red-400 focus:ring-red-200'
    : 'border-line bg-surface-1 focus:border-brand/40 focus:ring-brand/15'

  return (
    <div>
      <FieldLabelSmall>
        CUIL <span className="text-red-500">*</span>
      </FieldLabelSmall>
      <div className="flex items-center gap-1.5">
        <input
          id={id}
          inputMode="numeric"
          maxLength={2}
          value={p}
          placeholder="00"
          onChange={(e) => emit(e.target.value, d)}
          aria-invalid={marcar || undefined}
          className={`w-12 rounded-brand border ${bordes} px-2 py-3 text-center text-sm font-medium text-ink transition-all focus:bg-white focus:outline-none focus:ring-2`}
          aria-label="Prefijo del CUIL"
        />
        <span className="text-brand-muted">-</span>
        <input
          value={medio}
          disabled
          className="min-w-0 flex-1 rounded-brand border border-line bg-surface-1 px-3 py-3 text-center text-sm font-medium text-ink opacity-70"
          aria-label="DNI (no editable)"
        />
        <span className="text-brand-muted">-</span>
        <input
          inputMode="numeric"
          maxLength={1}
          value={d}
          placeholder="0"
          onChange={(e) => emit(p, e.target.value)}
          aria-invalid={marcar || undefined}
          className={`w-10 rounded-brand border ${bordes} px-2 py-3 text-center text-sm font-medium text-ink transition-all focus:bg-white focus:outline-none focus:ring-2`}
          aria-label="Dígito verificador del CUIL"
        />
      </div>
      {invalido ? (
        <p className="mt-1 text-[11px] text-red-600">
          El CUIL no es válido: revisá los 2 primeros dígitos y el último.
        </p>
      ) : invalid ? (
        <p className="mt-1 text-xs text-red-500">Completá los 2 primeros dígitos y el último.</p>
      ) : (
        <p className="mt-1 text-[11px] text-brand-muted">Completá los 2 primeros dígitos y el último.</p>
      )}
    </div>
  )
}
