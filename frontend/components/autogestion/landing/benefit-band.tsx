import Link from 'next/link'
import { BENEFICIO_OFF, BENEFICIO_VIGENCIA, CTA_HREF } from './content'
import { btnOnbrand } from './styles'

// Banda de beneficio: gradiente de marca + cifra de descuento de fondo (ver BENEFICIO_OFF en content.ts).
// Sin parallax de scroll, para no depender de JS.
export function BenefitBand() {
  return (
    <section
      className="relative overflow-hidden bg-gradient-to-br from-brand to-brand-dark px-6 py-[72px] pb-20 text-white"
      aria-labelledby="benefit-title"
    >
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <span className="absolute -right-10 -top-16 h-[480px] w-[480px] rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.07)_0%,transparent_70%)]" />
        <span className="absolute left-[2%] top-1/2 -translate-y-1/2 select-none text-[clamp(120px,20vw,220px)] font-extrabold leading-none tracking-[-0.05em] text-white/[0.07]">
          &minus;%
        </span>
      </div>

      <div className="relative mx-auto grid max-w-[1152px] grid-cols-1 items-center gap-10 md:grid-cols-2">
        <p
          className="hidden select-none items-center justify-center text-[clamp(72px,13vw,130px)] font-extrabold leading-none tracking-[-0.05em] text-white/[0.22] md:flex"
          aria-hidden="true"
        >
          &minus;%
        </p>

        <div className="flex flex-col gap-[18px]">
          <p className="inline-flex w-fit items-center gap-[7px] rounded-full bg-white/[0.16] px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-white/90">
            Beneficio de autogestión
          </p>
          <h2
            id="benefit-title"
            className="text-[clamp(1.5rem,3vw,2.25rem)] font-bold leading-[1.2] tracking-[-0.025em] text-white"
          >
            Afiliarte online tiene un beneficio extra
          </h2>
          <p className="text-base leading-[1.7] text-white/[0.88]">
            Gestioná tu afiliación de forma independiente y obtené un beneficio de hasta{' '}
            <strong className="text-white">{BENEFICIO_OFF}*</strong> sobre tu cuota.
          </p>
          <p>
            <Link href={`${CTA_HREF}?origen=beneficio`} className={btnOnbrand}>
              Aprovechá el beneficio
            </Link>
          </p>
          <p className="text-xs text-white/[0.72]">
            Solo disponible a través de este canal de autogestión online.
          </p>
          <p className="text-xs text-white/[0.62]">*{BENEFICIO_VIGENCIA}.</p>
        </div>
      </div>
    </section>
  )
}
