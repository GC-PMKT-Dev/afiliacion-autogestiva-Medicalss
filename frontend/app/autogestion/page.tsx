import type { Metadata } from 'next'
import { LandingHeader } from '@/components/autogestion/landing/landing-header'
import { Hero } from '@/components/autogestion/landing/hero'
import { ComoFunciona } from '@/components/autogestion/landing/como-funciona'
import { Planes } from '@/components/autogestion/landing/planes'
import { CtaBand } from '@/components/autogestion/landing/cta-band'
import { SobreMedicals } from '@/components/autogestion/landing/sobre-medicals'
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
const OG_IMAGE = `${SITE}/img/social/og-medicals.jpg`
const LOGO_URL = `${SITE}/logo-medicals.webp`

export const metadata: Metadata = {
  title: "Afiliate online a Medical's — hasta 50% OFF",
  description:
    "Afiliate a la prepaga Medical's 100% online, a tu ritmo y sin intermediarios. Cotizá, elegí entre los planes MD150, MD250, MD350 y MD450 y obtené hasta 50% OFF por autogestión.",
  alternates: { canonical: PAGE_URL },
  openGraph: {
    type: 'website',
    siteName: "Medical's",
    locale: 'es_AR',
    url: PAGE_URL,
    title: "Afiliate online a Medical's — hasta 50% OFF",
    description:
      'Afiliación 100% online y autogestionada. Cotizá, elegí tu plan y obtené hasta 50% OFF por este canal.',
    images: [{ url: OG_IMAGE, width: 1200, height: 630, alt: "Medical's — Medicina para todos" }],
  },
  twitter: {
    card: 'summary_large_image',
    title: "Afiliate online a Medical's — hasta 50% OFF",
    description: 'Afiliación 100% online y autogestionada, sin llamadas ni intermediarios.',
    images: [OG_IMAGE],
  },
}

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': 'https://medicals.ar/#organization',
      name: "Medical's",
      legalName: "Medical's Organization de Prestaciones Médicas Privadas Sociedad Anónima",
      alternateName: "Medical's — Medicina para todos",
      url: 'https://medicals.ar/',
      logo: LOGO_URL,
      image: OG_IMAGE,
      taxID: '33578615399',
      foundingDate: '1990',
      slogan: 'Medicina para todos',
      address: {
        '@type': 'PostalAddress',
        streetAddress: 'Marcelo T. de Alvear 2225',
        addressLocality: 'Ciudad Autónoma de Buenos Aires',
        postalCode: 'C1122AAI',
        addressCountry: 'AR',
      },
      contactPoint: [
        {
          '@type': 'ContactPoint',
          contactType: 'sales',
          telephone: '+54-11-4373-9999',
          email: 'info@medicals.ar',
          areaServed: 'AR',
          availableLanguage: ['es-AR'],
        },
      ],
    },
    {
      '@type': 'WebPage',
      '@id': `${PAGE_URL}#webpage`,
      url: PAGE_URL,
      name: "Afiliate online a Medical's — hasta 50% OFF",
      description:
        "Afiliación 100% online y autogestionada a la prepaga Medical's, sin llamadas ni intermediarios.",
      inLanguage: 'es-AR',
      about: { '@id': 'https://medicals.ar/#organization' },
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
      name: "Planes de salud Medical's",
      provider: { '@id': 'https://medicals.ar/#organization' },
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
        <SobreMedicals />
        <BenefitBand />
        <Testimonios />
        <Faq />
      </main>
      <LandingFooter />
      <StickyCta />
    </>
  )
}
