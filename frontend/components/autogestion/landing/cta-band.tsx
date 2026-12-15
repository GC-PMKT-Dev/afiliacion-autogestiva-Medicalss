import Link from 'next/link'
import { CTA_HREF } from './content'
import { Reveal } from './reveal'
import { btnPrimary } from './styles'

export function CtaBand() {
  return (
    <section
      className="bg-gradient-to-br from-brand-soft to-brand-soft-2 px-6 py-14 text-center"
      aria-labelledby="cta-band-title"
    >
      <Reveal className="mx-auto max-w-[680px]">
        <h2
          id="cta-band-title"
          className="mb-2.5 text-[clamp(1.4rem,2.8vw,1.875rem)] font-bold tracking-[-0.025em] text-heading"
        >
          ¿Todo listo para empezar?
        </h2>
        <p className="mb-7 text-base text-body">
          Conocé las opciones disponibles para vos e iniciá tu afiliación online.
        </p>
        <Link href={CTA_HREF} className={btnPrimary}>
          Iniciar afiliación
        </Link>
      </Reveal>
    </section>
  )
}
