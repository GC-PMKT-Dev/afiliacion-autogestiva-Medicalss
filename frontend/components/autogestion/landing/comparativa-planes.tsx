import { Check, ChevronDown, Minus } from 'lucide-react'
import { COMPARATIVA_COLS, COMPARATIVA_ROWS, PLAN_CHECK, type PlanTier } from './content'

/**
 * Disclosure "Comparar planes" con la tabla de coberturas por plan. Se usa en el
 * landing (components/autogestion/landing/planes.tsx) y en el cotizador
 * (app/autogestion/cotizador) para tener la cartilla en el momento de decisión.
 */
export function ComparativaPlanes({
  className = '',
  summary = 'Comparar planes',
}: {
  className?: string
  summary?: string
}) {
  // Sin coberturas cargadas en content.ts no hay nada que comparar.
  if (COMPARATIVA_ROWS.length === 0) return null
  return (
    <details className={`group text-center ${className}`}>
      <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 py-1 text-sm font-medium text-brand-text underline underline-offset-[3px] [&::-webkit-details-marker]:hidden">
        {summary}
        <ChevronDown className="h-3 w-3 transition-transform group-open:rotate-180" />
      </summary>
      <div className="mt-5 overflow-x-auto rounded-brand-lg border-[1.5px] border-line text-left">
        <table className="w-full min-w-[480px] border-collapse text-[13px]">
          <caption className="sr-only">
            Comparación de coberturas incluidas en cada plan de Cober
          </caption>
          <thead>
            <tr className="border-b border-line bg-surface-2">
              <th scope="col" className="px-4 py-3.5 text-left font-bold text-ink">
                Cobertura
              </th>
              {COMPARATIVA_COLS.map((c, i) => (
                <th
                  key={c}
                  scope="col"
                  className={`px-3 py-3.5 text-center font-bold ${PLAN_CHECK[(i + 1) as PlanTier]}`}
                >
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {COMPARATIVA_ROWS.map((row, ri) => (
              <tr key={row.label} className={ri % 2 === 0 ? 'bg-surface-2' : 'bg-white'}>
                <th
                  scope="row"
                  className="border-t border-line-soft px-4 py-3 text-left font-normal text-body"
                >
                  {row.label}
                </th>
                {row.v.map((val, ci) => (
                  <td key={ci} className="border-t border-line-soft px-3 py-3 text-center">
                    {val ? (
                      <Check className={`mx-auto h-[17px] w-[17px] ${PLAN_CHECK[(ci + 1) as PlanTier]}`} />
                    ) : (
                      <Minus className="mx-auto h-[17px] w-[17px] text-brand-muted/40" />
                    )}
                    <span className="sr-only">{val ? 'Sí' : 'No'}</span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}
