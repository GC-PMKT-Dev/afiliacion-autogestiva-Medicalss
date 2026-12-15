import Image from 'next/image'
import Link from 'next/link'
import { publicAsset } from '@/lib/config'
import { HERO_PROOF } from './content'
import { CtaLink } from './cta-link'
import { btnPrimary, btnLg, btnBlock } from './styles'

function CheckMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="shrink-0">
      <circle cx="8" cy="8" r="7.5" stroke="#CE4A88" strokeWidth="1.3" />
      <path d="M5 8l2.5 2.5 3.5-3.5" stroke="#CE4A88" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function Hero() {
  return (
    <section
      id="hero"
      className="relative isolate flex min-h-[100svh] flex-col items-center justify-center overflow-hidden pt-[68px]"
      aria-labelledby="hero-title"
    >
      <Image
        src={publicAsset('/img/hero/hero-1200.webp')}
        alt=""
        fill
        priority
        sizes="100vw"
        className="-z-20 object-cover object-center"
      />
      <div className="absolute inset-0 -z-10 bg-white/[0.38]" aria-hidden="true" />

      <div className="flex w-full max-w-[740px] flex-col items-center px-6 py-14 pb-[72px] text-center">
        <p className="mb-8 inline-flex items-center gap-2 rounded-full border border-brand-border bg-brand-soft px-[18px] py-[7px]">
          <span className="h-[7px] w-[7px] shrink-0 rounded-full bg-brand" aria-hidden="true" />
          <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-brand-text">
            Beneficio exclusivo online
          </span>
        </p>

        <h1
          id="hero-title"
          className="mb-7 text-[clamp(2.5rem,8vw,5rem)] font-extrabold leading-[1.06] tracking-[-0.03em] text-heading"
        >
          Tu plan de salud,
          <br className="hidden sm:inline" /> <span className="text-brand-text">más simple</span>
        </h1>

        <div className="mb-9 max-w-[560px]">
          <p className="text-[clamp(15px,2.2vw,17px)] leading-[1.7] text-body">
            Afiliate a Medical&apos;s de forma 100% online y obtené
          </p>
          <p className="text-[clamp(15px,2.2vw,17px)] leading-[1.7] text-body">
            <strong className="mb-1.5 block text-[clamp(1.375rem,3.5vw,2.25rem)] font-extrabold leading-[1.1] tracking-[-0.02em] text-brand-text">
              hasta 50% OFF*
            </strong>
            en el plan que elijas afiliándote por este canal.
          </p>
        </div>

        <ul className="mb-5 flex flex-wrap justify-center gap-x-6 gap-y-2.5">
          {HERO_PROOF.map((item) => (
            <li key={item} className="flex items-center gap-2 text-sm font-medium text-body">
              <CheckMark />
              <span>{item}</span>
            </li>
          ))}
        </ul>

        <div className="mb-3 w-full max-w-[360px]">
          <CtaLink location="hero" className={`${btnPrimary} ${btnLg} ${btnBlock}`}>
            Iniciar mi afiliación online
          </CtaLink>
        </div>

        <p className="mb-2 text-xs font-medium text-brand-text">
          Tené tu WhatsApp a mano · Disponible en CABA y Gran Buenos Aires
        </p>
        <p className="mb-2 text-xs text-brand-muted">
          ¿Ya empezaste?{' '}
          <Link href="/autogestion/continuar" className="font-semibold text-brand-text underline underline-offset-2">
            Retomá tu afiliación
          </Link>
        </p>
        <p className="text-xs text-brand-muted">*Promoción válida por 12 meses.</p>
      </div>
    </section>
  )
}
