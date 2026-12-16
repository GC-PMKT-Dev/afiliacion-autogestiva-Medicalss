import type { Metadata, Viewport } from 'next'
import Script from 'next/script'
import { poppins } from './fonts'
import { AnalyticsProvider } from '@/components/autogestion/analytics-provider'
import { RouteTracker } from '@/components/autogestion/route-tracker'
import { FieldTracker } from '@/components/autogestion/field-tracker'
import { BASE_PATH } from '@/lib/config'

// Google Tag Manager de Cober. Solo se carga con NEXT_PUBLIC_GTM_ID: el ID que venía por
// defecto era el de Medical's y mandaba el tráfico a su cuenta.
// NEXT_PUBLIC_GTM_ID vacío o ausente = sin GTM.
const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID ?? ''

// Microsoft Clarity (mapas de calor, grabaciones). Sólo en el funnel: ni /admin
// ni /backoffice lo cargan. Vacío = sin Clarity. El loader es una ruta propia
// (app/analytics/clarity.js) que comparten las landings estáticas.
const CLARITY_ID = process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID
// Eventos propios en la base de la app (pestaña «Mapa de calor» del admin).
const FUNNEL_EVENTOS = process.env.NEXT_PUBLIC_FUNNEL_EVENTOS === '1'

// Host público del deploy (nginx sirve la app bajo /afiliaciones-venta-autogestiva).
const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ??
  'https://360.cober.online/afiliaciones-venta-autogestiva'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'Autogestión — Cober',
    template: '%s · Cober',
  },
  description:
    'Afiliate a la prepaga Cober 100% online, a tu ritmo y sin intermediarios.',
  authors: [{ name: 'Cober' }],
}

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#002850',
}

// El funnel de autogestión vive aislado del resto de la app: tipografía Poppins,
// tokens de marca Cober y solo modo claro (ver .autogestion-root en
// app/globals.css). Sin ThemeProvider — el toggle claro/oscuro se eliminó.
export default function AutogestionLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className={`${poppins.variable} autogestion-root min-h-screen`}>
      {GTM_ID && (
        <>
        <Script id="gtm" strategy="afterInteractive">
          {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','${GTM_ID}');`}
        </Script>
        <noscript>
          <iframe
            src={`https://www.googletagmanager.com/ns.html?id=${GTM_ID}`}
            height="0"
            width="0"
            style={{ display: 'none', visibility: 'hidden' }}
          />
        </noscript>
        </>
      )}
      {CLARITY_ID && <Script id="clarity" src={`${BASE_PATH}/analytics/clarity.js`} strategy="afterInteractive" />}
      {(CLARITY_ID || FUNNEL_EVENTOS) && <FieldTracker />}
      <AnalyticsProvider />
      <RouteTracker />
      {children}
    </div>
  )
}
