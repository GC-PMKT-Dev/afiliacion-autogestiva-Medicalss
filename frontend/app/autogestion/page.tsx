import type { Metadata } from 'next'
import { LandingHeader } from '@/components/autogestion/landing/landing-header'
import { Hero } from '@/components/autogestion/landing/hero'
import { ComoFunciona } from '@/components/autogestion/landing/como-funciona'
import { Planes } from '@/components/autogestion/landing/planes'
import { CtaBand } from '@/components/autogestion/landing/cta-band'
import { SobreCober } from '@/components/autogestion/landing/sobre-cober'
import { BenefitBand } from '@/components/autogestion/landing/benefit-band'
import { Testimonios } from '@/components/autogestion/landing/testimonios'
import { Faq } from '@/components/autogestion/landing/faq'
import { LandingFooter } from '@/components/autogestion/landing/landing-footer'
import { StickyCta } from '@/components/autogestion/landing/sticky-cta'
import { FAQ, PLANES } from '@/components/autogestion/landing/content'

const SITE = (
  process.env.NEXT_PUBLIC_SITE_URL ?? 'https://360.cober.online/afiliaciones-venta-autogestiva'
).replace(/\/$/, '')
const PAGE_URL = `${SITE}/autogestion`
// [COMPLETAR: imagen social de Cober 1200x630]. Mientras tanto, el logo.
const OG_IMAGE = `${SITE}/logo-cober-horizontal.png`
const LOGO_URL = `${SITE}/logo-cober-horizontal.png`
const ORG_ID = `${SITE}/#organization`

export const metadata: Metadata = {
  title: 'Afiliate online a Cober',
  description:
    'Afiliate a la prepaga Cober 100% online, a tu ritmo y sin intermediarios. Cotizá y elegí entre los planes BM200, BM400 y BM500.',
  alternates: { canonical: PAGE_URL },
  openGraph: {
    type: 'website',
    siteName: 'Cober',
    locale: 'es_AR',
    url: PAGE_URL,
    title: 'Afiliate online a Cober',
    description: 'Afiliación 100% online y autogestionada. Cotizá y elegí tu plan.',
    images: [{ url: OG_IMAGE, alt: 'Cober — Medicina Privada' }],
  },
  twitter: {
    card: 'summary',
    title: 'Afiliate online a Cober',
    description: 'Afiliación 100% online y autogestionada, sin llamadas ni intermediarios.',
    images: [OG_IMAGE],
  },
}

// [COMPLETAR: razón social, CUIT, domicilio y contacto de Cober para
// legalName / taxID / address / contactPoint]. Solo se publica lo confirmado.
const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': ORG_ID,
      name: 'Cober',
      alternateName: 'Cober — Medicina Privada',
      logo: LOGO_URL,
      slogan: 'Medicina Privada',
    },
    {
      '@type': 'WebPage',
      '@id': `${PAGE_URL}#webpage`,
      url: PAGE_URL,
      name: 'Afiliate online a Cober',
      description:
        'Afiliación 100% online y autogestionada a la prepaga Cober, sin llamadas ni intermediarios.',
      inLanguage: 'es-AR',
      about: { '@id': ORG_ID },
      primaryImageOfPage: OG_IMAGE,
      potentialAction: {
        '@type': 'RegisterAction',
        name: 'Iniciar mi afiliación online',
        target: {
          '@type': 'EntryPoint',
          urlTemplate: `${SITE}/autogestion/iniciar`,
          actionPlatform: [
            'https://schema.org/DesktopWebPlatform',
            'https://schema.org/MobileWebPlatform',
          ],
        },
      },
    },
    {
      '@type': 'Service',
      serviceType: 'Medicina prepaga',
      name: 'Planes de salud Cober',
      provider: { '@id': ORG_ID },
      areaServed: { '@type': 'Country', name: 'Argentina' },
      audience: { '@type': 'Audience', audienceType: 'Personas y grupos familiares' },
      hasOfferCatalog: {
        '@type': 'OfferCatalog',
        name: 'Planes disponibles por autogestión online',
        itemListElement: PLANES.map((p) => ({
          '@type': 'Offer',
          name: `${p.name} — ${p.sub}`,
          category: 'Plan de medicina prepaga',
          priceCurrency: 'ARS',
          availability: 'https://schema.org/InStock',
          itemOffered: { '@type': 'Service', name: p.name, description: p.features.join('. ') + '.' },
        })),
      },
    },
    {
      '@type': 'FAQPage',
      '@id': `${PAGE_URL}#faq`,
      inLanguage: 'es-AR',
      mainEntity: FAQ.map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a },
      })),
    },
  ],
}

export default function AutogestionLandingPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-[100] focus:rounded-brand focus:bg-brand-cta focus:px-5 focus:py-3 focus:text-sm focus:font-semibold focus:text-white"
      >
        Saltar al contenido principal
      </a>
      <LandingHeader />
      <main id="contenido">
        <Hero />
        <ComoFunciona />
        <Planes />
        <CtaBand />
        <SobreCober />
        <BenefitBand />
        <Testimonios />
        <Faq />
      </main>
      <LandingFooter />
      <StickyCta />
    </>
  )
}
