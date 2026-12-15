'use client'

import { useEffect, useState } from 'react'
import api from '@/lib/api'
import { API_URL } from '@/lib/config'
import { ERRORES, TIPOS_CLICK, nombrePantalla, seg } from './comun'

interface Evento {
  evento: string
  pantalla: string | null
  campo: string | null
  etiqueta: string | null
  valor: number | null
  motivo: string | null
  hora: string
  desde_inicio_ms: number
}

// Eventos que repiten información de otros (la vista ya dice el paso; el click
// ya dice el CTA; el campo ya dice el tiempo).
const OMITIDOS = new Set([
  'landing_cta_click',
  'campo_lento',
  'poliza_paso_datos',
  'poliza_paso_integrantes',
  'poliza_paso_salud',
  'poliza_paso_resumen',
])

const HITOS: Record<string, string> = {
  iniciar_submit: 'Pidió el código de verificación',
  otp_verificado: 'Verificó el código',
  cotizacion_generada: 'Cotizó',
  cotizacion_retomada: 'Retomó una cotización guardada',
  plan_elegido: 'Eligió un plan',
  poliza_revision_abierta: 'Abrió la revisión final',
  poliza_terminos_abiertos: 'Abrió los términos y condiciones',
  poliza_generada: 'Envió la solicitud',
  poliza_documentos_incompletos: 'Envió la solicitud, pero fallaron documentos',
  poliza_borrador_retomado: 'Retomó una solicitud guardada',
  poliza_borrador_descartado: 'Descartó la solicitud guardada y empezó de nuevo',
  abandono: 'Cerró o salió de la página',
  recarga: 'Recargó la página',
  pestana_oculta: 'Se fue a otra pestaña o app',
}

const nombre = (e: Evento) => `«${e.etiqueta || e.campo || '—'}»`
const segDe = (ms: number | null) => seg(ms === null ? null : ms / 1000)

function describir(e: Evento): { texto: string; tono?: 'hito' | 'error' | 'suave' } {
  switch (e.evento) {
    case 'vista':
      return { texto: `Entró a ${nombrePantalla(e.pantalla)}`, tono: 'hito' }
    case 'tiempo_pantalla':
      return { texto: `Estuvo ${segDe(e.valor)} activo en ${nombrePantalla(e.pantalla)}`, tono: 'suave' }
    case 'click':
      return { texto: `Click en ${nombre(e)}${e.motivo ? ` (${(TIPOS_CLICK[e.motivo] ?? e.motivo).toLowerCase()})` : ''}` }
    case 'click_sin_accion':
      return { texto: `Click sin acción${e.etiqueta ? ` sobre «${e.etiqueta}»` : ''}`, tono: 'error' }
    case 'campo': {
      const t = segDe(e.valor)
      switch (e.motivo) {
        case 'completado':
          return { texto: `Completó ${nombre(e)} (${t})` }
        case 'corregido':
          return { texto: `Corrigió ${nombre(e)} (${t})` }
        case 'vacio':
          return { texto: `Dejó vacío ${nombre(e)} (${t})`, tono: 'error' }
        case 'con_error':
          return { texto: `${nombre(e)} quedó con error (${t})`, tono: 'error' }
        case 'sin_cambios':
          return { texto: `Pasó por ${nombre(e)} sin cambiarlo (${t})`, tono: 'suave' }
        case 'archivo_cargado':
          return { texto: `Cargó un archivo en ${nombre(e)}` }
        default:
          return { texto: `Campo ${nombre(e)}` }
      }
    }
    case 'campo_faltante':
      return { texto: `Le faltaba ${nombre(e)}`, tono: 'error' }
    case 'poliza_paso_incompleto':
      return { texto: `Tocó «Siguiente» con ${e.valor ?? '?'} dato(s) sin completar`, tono: 'error' }
    case 'espera_api': {
      const ok = (e.motivo ?? '').startsWith('2')
      return {
        texto: `Esperó ${segDe(e.valor)} al servidor (${e.campo}) · ${ok ? 'OK' : `error ${e.motivo}`}`,
        tono: ok ? 'suave' : 'error',
      }
    }
    default:
      if (ERRORES[e.evento]) return { texto: `Error ${ERRORES[e.evento].toLowerCase()} (${e.motivo ?? 'sin motivo'})`, tono: 'error' }
      return { texto: HITOS[e.evento] ?? e.evento, tono: HITOS[e.evento] ? 'hito' : undefined }
  }
}

const reloj = (ms: number) => {
  const s = Math.floor(ms / 1000)
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

/** Paso a paso de una sesión, con el tiempo activo por pantalla. */
export function RecorridoDetalle({ sesionId }: { sesionId: string }) {
  const [eventos, setEventos] = useState<Evento[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api
      .get(`${API_URL}/admin/mapa-caliente/recorrido/${sesionId}`)
      .then(({ data }) => setEventos(data.eventos))
      .catch((err) => setError(err.response?.data?.message ?? 'No se pudo cargar el recorrido.'))
  }, [sesionId])

  if (error) return <p className="text-xs text-destructive">{error}</p>
  if (!eventos) return <p className="text-xs text-muted-foreground">Cargando paso a paso…</p>

  // Tiempo activo total por pantalla, en el orden en que las visitó.
  const tiempos = new Map<string, number>()
  eventos.forEach((e) => {
    if (e.evento === 'tiempo_pantalla' && e.pantalla) tiempos.set(e.pantalla, (tiempos.get(e.pantalla) ?? 0) + (e.valor ?? 0))
  })
  const visibles = eventos.filter((e) => !OMITIDOS.has(e.evento))

  return (
    <div className="space-y-3 py-2">
      {tiempos.size > 0 && (
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="font-medium">Tiempo activo por pantalla:</span>
          {[...tiempos.entries()].map(([p, ms]) => (
            <span key={p} className="rounded-md border px-2 py-0.5 tabular-nums">
              {nombrePantalla(p)} · {segDe(ms)}
            </span>
          ))}
        </div>
      )}
      <ol className="max-h-[420px] space-y-1 overflow-y-auto pr-2 text-xs">
        {visibles.map((e, i) => {
          const { texto, tono } = describir(e)
          return (
            <li key={i} className="flex gap-3">
              <span className="w-12 shrink-0 tabular-nums text-muted-foreground" title={e.hora}>
                {reloj(e.desde_inicio_ms)}
              </span>
              <span
                className={'min-w-0 break-words ' + (
                  tono === 'hito'
                    ? 'font-semibold'
                    : tono === 'error'
                      ? 'text-[#d03b3b]'
                      : tono === 'suave'
                        ? 'text-muted-foreground'
                        : ''
                )}
              >
                {texto}
              </span>
            </li>
          )
        })}
      </ol>
      <p className="text-[11px] text-muted-foreground">
        Por privacidad no se guarda lo que la persona escribe ni qué opción elige; en salud y datos personales los clicks
        figuran como «área protegida».
      </p>
    </div>
  )
}
