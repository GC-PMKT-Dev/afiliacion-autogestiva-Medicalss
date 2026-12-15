'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { registrarVista } from '@/lib/analytics'

// Las navegaciones con router.push no recargan la página, así que GTM no ve un
// Page View nuevo en /verificar, /cotizador, etc. Avisamos cada cambio de ruta
// (incluida la carga inicial) con un evento virtual_page_view en el dataLayer.
export function RouteTracker() {
  const pathname = usePathname()

  useEffect(() => {
    const w = window as unknown as { dataLayer?: Record<string, unknown>[] }
    w.dataLayer = w.dataLayer || []
    w.dataLayer.push({
      event: 'virtual_page_view',
      page_path: window.location.pathname,
      page_location: window.location.href,
      page_title: document.title,
    })
    // Base de la app (pestaña «Mapa de calor»): vista + tiempo en la pantalla anterior.
    registrarVista()
  }, [pathname])

  return null
}
