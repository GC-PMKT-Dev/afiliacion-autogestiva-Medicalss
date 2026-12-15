'use client'

import { useEffect, useState } from 'react'
import { GOOGLE_MAPS_API_KEY } from '@/lib/config'

// Carga el script de Google Maps JS (librería Places) una sola vez por sesión.
// Deduplicado a nivel módulo: aunque varios componentes llamen al hook, el
// <script> se agrega una única vez.

let loaderPromise: Promise<void> | null = null

function loadGoogleMaps(): Promise<void> {
  if (loaderPromise) return loaderPromise

  loaderPromise = new Promise<void>((resolve, reject) => {
    if (typeof window === 'undefined') return
    const w = window as unknown as { google?: { maps?: { places?: unknown } } }
    if (w.google?.maps?.places) return resolve()

    if (!GOOGLE_MAPS_API_KEY) {
      return reject(new Error('Falta NEXT_PUBLIC_GOOGLE_MAPS_API_KEY'))
    }

    const existing = document.querySelector<HTMLScriptElement>('script[data-google-maps]')
    if (existing) {
      existing.addEventListener('load', () => resolve())
      existing.addEventListener('error', () => reject(new Error('No se pudo cargar Google Maps')))
      return
    }

    const params = new URLSearchParams({
      key: GOOGLE_MAPS_API_KEY,
      libraries: 'places',
      language: 'es',
      region: 'AR',
    })
    const script = document.createElement('script')
    script.src = `https://maps.googleapis.com/maps/api/js?${params.toString()}`
    script.async = true
    script.defer = true
    script.dataset.googleMaps = 'true'
    script.addEventListener('load', () => resolve())
    script.addEventListener('error', () => reject(new Error('No se pudo cargar Google Maps')))
    document.head.appendChild(script)
  })

  return loaderPromise
}

// Si el script queda colgado (red que traga la request, key mal restringida que
// nunca responde), lo tratamos como fallo para poder degradar al <select>.
const LOAD_TIMEOUT_MS = 8000

export function useGoogleMaps() {
  const [state, setState] = useState<{ ready: boolean; error: string | null }>({
    ready: false,
    error: null,
  })

  useEffect(() => {
    let alive = true
    let timer: ReturnType<typeof setTimeout> | null = null

    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new Error('Google Maps tardó demasiado en cargar')),
        LOAD_TIMEOUT_MS,
      )
    })

    Promise.race([loadGoogleMaps(), timeout])
      .then(
        () => alive && setState({ ready: true, error: null }),
        (err: Error) => alive && setState({ ready: false, error: err.message }),
      )
      .finally(() => {
        if (timer) clearTimeout(timer)
      })

    return () => {
      alive = false
      if (timer) clearTimeout(timer)
    }
  }, [])

  return state
}
