import { Check } from 'lucide-react'
import { PLANES, PLAN_BAR, PLAN_CHECK } from './content'
import { ComparativaPlanes } from './comparativa-planes'
import { Reveal } from './reveal'
import { container, section, h2 } from './styles'

export function Planes() {
  return (
    <section id="planes" className={`bg-white ${section}`} aria-labelledby="planes-title">
      <div className={container}>
        <Reveal className="mb-11 text-center">
          <h2 id="planes-title" className={h2}>
            Encontrá el plan para vos
          </h2>
          <p className="mx-auto mt-3 max-w-[500px] text-base text-body">
            Explorá las opciones disponibles y elegí la cobertura que mejor se adapte a vos y tu familia.
          </p>
        </Reveal>

        <Reveal as="ul" className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {PLANES.map((p) => (
            <li
              key={p.id}
              className={`relative flex flex-col overflow-hidden rounded-brand-lg border-[1.5px] bg-white transition-all hover:-translate-y-[3px] hover:shadow-[0_14px_34px_rgba(28,21,32,0.09)] ${
                p.tier === 2 ? 'border-plan-2/30' : 'border-line'
              }`}
            >
              <span className={`h-1 ${PLAN_BAR[p.tier]}`} aria-hidden="true" />
              {p.flag && (
                <p className="absolute right-3.5 top-3.5 rounded-full bg-plan-2/15 px-2.5 py-[3px] text-[11px] font-semibold text-plan-2">
                  {p.flag}
                </p>
              )}
              <div className="flex flex-1 flex-col p-5 pb-6">
                <p className="mb-0.5 flex items-center gap-2">
                  <span className={`h-[9px] w-[9px] shrink-0 rounded-full ${PLAN_BAR[p.tier]}`} aria-hidden="true" />
                  <span className="text-lg font-bold tracking-[-0.02em] text-ink">{p.name}</span>
                </p>
                <p className="mb-4 text-xs font-medium text-brand-muted">{p.sub}</p>
                <ul className="flex flex-col gap-2.5">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-[13px] leading-[1.45] text-ink-2">
                      <Check className={`mt-px h-3.5 w-3.5 shrink-0 ${PLAN_CHECK[p.tier]}`} />
                      {f}
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          ))}
        </Reveal>

        <ComparativaPlanes className="mt-7" />
      </div>
    </section>
  )
}
