import Link from 'next/link'
import { STEPS, CTA_HREF } from './content'
import { Reveal } from './reveal'
import { btnPrimary, container, section, h2 } from './styles'

export function ComoFunciona() {
  return (
    <section id="como-funciona" className={`bg-surface-1 ${section}`} aria-labelledby="pasos-title">
      <div className={container}>
        <Reveal className="mb-11 text-center">
          <h2 id="pasos-title" className={h2}>
            Afiliarte es más simple de lo que pensás
          </h2>
          <p className="mx-auto mt-3 max-w-[500px] text-base text-body">
            Un proceso claro, guiado y completamente online.
          </p>
        </Reveal>

        <Reveal as="ol" className="mx-auto flex max-w-[640px] flex-col">
          {STEPS.map((s, i) => (
            <li key={s.n} className="flex gap-4">
              <div className="flex flex-col items-center" aria-hidden="true">
                <span
                  className={`flex h-12 w-12 items-center justify-center rounded-[12px] border text-sm font-bold ${
                    i === 0
                      ? 'border-transparent bg-brand-cta text-white shadow-[0_4px_14px_rgba(206,74,136,0.25)]'
                      : 'border-line bg-white text-brand-text shadow-[0_1px_4px_rgba(28,21,32,0.06)]'
                  }`}
                >
                  {s.n}
                </span>
                {i < STEPS.length - 1 && <span className="my-1.5 w-px flex-1 bg-brand/20" />}
              </div>
              <div className="flex-1 pb-7 pt-1">
                <h3 className="mb-1.5 text-[15px] font-semibold text-heading">{s.title}</h3>
                <p className="text-sm leading-[1.6] text-body">{s.body}</p>
              </div>
            </li>
          ))}
        </Reveal>

        <Reveal className="mt-12 flex flex-col items-center gap-4 text-center">
          <p className="text-[13px] text-brand-muted">
            Todo se completa online. Sin necesidad de coordinar con ningún asesor.
          </p>
          <Link href={CTA_HREF} className={btnPrimary}>
            Iniciar mi afiliación online
          </Link>
        </Reveal>
      </div>
    </section>
  )
}
