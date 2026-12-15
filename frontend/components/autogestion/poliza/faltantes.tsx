'use client'

import { useEffect, useRef } from 'react'
import { AlertCircle } from 'lucide-react'

// Campos obligatorios que faltan para avanzar de paso en la solicitud. Cada
// paso los calcula (faltantesDatos / faltantesIntegrantes / faltantesSalud) y
// la página, al tocar «Siguiente» con algo pendiente, los marca en rojo, los
// lista y lleva el foco al primero.

export interface CampoFaltante {
  /** id del elemento del DOM que recibe el foco. */
  id: string
  /** Qué falta ("Fecha de nacimiento"). */
  label: string
  /** Dónde está ("Domicilio", "Juan Pérez"). */
  grupo: string
  /** Datos para que el paso lo haga visible (sección, integrante, persona…). */
  meta?: Record<string, string>
}

/** Pedido de foco; `n` cambia en cada pedido para re-disparar aunque el id se repita. */
export interface SolicitudFoco {
  id: string
  n: number
}

/**
 * Centra y enfoca el campo, con un destello rojo. Reintenta un rato porque el
 * campo puede estar montándose (sección que se abre, cambio de persona).
 */
export function enfocarCampo(id: string, intentos = 12) {
  const el = document.getElementById(id)
  if (!el) {
    if (intentos > 0) setTimeout(() => enfocarCampo(id, intentos - 1), 100)
    return
  }
  el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  el.focus({ preventScroll: true })
  el.classList.remove('campo-foco')
  void el.offsetWidth // reinicia la animación si se pide dos veces seguidas
  el.classList.add('campo-foco')
  setTimeout(() => el.classList.remove('campo-foco'), 1500)
}

/**
 * En cada pedido de foco: primero `revelar` (abrir la sección / integrante /
 * persona que contiene el campo) y después enfocarlo.
 */
export function useFocoCampo(foco: SolicitudFoco | null | undefined, revelar: (id: string) => void) {
  const revelarRef = useRef(revelar)
  useEffect(() => {
    revelarRef.current = revelar
  })
  useEffect(() => {
    if (!foco) return
    revelarRef.current(foco.id)
    const t = setTimeout(() => enfocarCampo(foco.id), 250)
    return () => clearTimeout(t)
  }, [foco])
}

/** Etiqueta para el título de una sección / integrante con datos pendientes. */
export function BadgeFaltan({ n }: { n: number }) {
  return (
    <span className="shrink-0 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
      {n === 1 ? 'Falta 1 dato' : `Faltan ${n} datos`}
    </span>
  )
}

const MAX_VISIBLES = 8

/** Aviso con la lista de lo que falta; cada ítem lleva al campo. */
export function ResumenFaltantes({ items, onIr }: { items: CampoFaltante[]; onIr: (id: string) => void }) {
  if (items.length === 0) return null
  return (
    <div role="alert" className="rounded-brand-lg border border-red-200 bg-red-50 p-4">
      <p className="flex items-center gap-2 text-sm font-bold text-red-700">
        <AlertCircle className="h-4 w-4 shrink-0" />
        Para avanzar te falta completar {items.length === 1 ? '1 dato' : `${items.length} datos`}:
      </p>
      <ul className="mt-2 space-y-1 pl-6">
        {items.slice(0, MAX_VISIBLES).map((f) => (
          <li key={f.id} className="list-disc text-xs text-red-700 marker:text-red-400">
            <button type="button" onClick={() => onIr(f.id)} className="text-left underline-offset-2 hover:underline">
              <span className="font-semibold">{f.label}</span>
              {f.grupo && <span data-clarity-mask="true" className="text-red-700/70"> · {f.grupo}</span>}
            </button>
          </li>
        ))}
      </ul>
      {items.length > MAX_VISIBLES && (
        <p className="mt-1 pl-6 text-xs text-red-700/80">y {items.length - MAX_VISIBLES} más…</p>
      )}
    </div>
  )
}
