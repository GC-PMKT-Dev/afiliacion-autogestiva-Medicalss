import { Star } from 'lucide-react'
import { TESTIMONIOS } from './content'
import { Reveal } from './reveal'
import { container, section, h2, eyebrow } from './styles'

export function Testimonios() {
  // Sin testimonios reales cargados en content.ts, la sección no se muestra.
  if (TESTIMONIOS.length === 0) return null
  return (
    <section className={`bg-surface-1 ${section}`} aria-labelledby="quotes-title">
      <div className={container}>
        <Reveal className="mb-11 text-center">
          <p className={`mb-2.5 ${eyebrow}`}>Experiencias reales</p>
          <h2 id="quotes-title" className={h2}>
            Lo que dicen sobre su experiencia
          </h2>
        </Reveal>

        <Reveal as="ul" className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {TESTIMONIOS.map((t) => (
            <li key={t.initials} className="flex">
              <figure className="flex flex-1 flex-col gap-[18px] rounded-brand-lg border-[1.5px] border-line bg-white p-6 transition-all hover:-translate-y-[3px] hover:shadow-[0_14px_34px_rgba(28,21,32,0.08)]">
                <p className="flex gap-[3px]" role="img" aria-label="Calificación: 5 de 5 estrellas">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} className="h-3.5 w-3.5 fill-brand text-brand" />
                  ))}
                </p>
                <blockquote className="flex-1 text-[15px] italic leading-[1.6] text-ink">
                  {t.quote}
                </blockquote>
                <figcaption className="flex items-center gap-3">
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[13px] font-semibold text-brand-text"
                    aria-hidden="true"
                  >
                    {t.initials}
                  </span>
                  <span>
                    <span className="block text-[13px] font-semibold text-ink">{t.who}</span>
                    <span className="mt-0.5 block text-xs text-brand-muted">{t.ctx}</span>
                  </span>
                </figcaption>
              </figure>
            </li>
          ))}
        </Reveal>
      </div>
    </section>
  )
}
