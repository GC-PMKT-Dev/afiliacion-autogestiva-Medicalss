'use client'

import { useEffect } from 'react'
import {
  campoSeguro,
  clarity,
  funnelCompleto,
  pantallaActual,
  registrarEvento,
  trackEvent,
  vaciarEventos,
} from '@/lib/analytics'
import { describirClick, esCampoSaludProtegido, etiquetaDeCampo, idEstable, posicionDelClick, slug } from '@/lib/analytics-dom'

// Más de esto con el foco en un campo = el campo "cuesta" (etiqueta campo_lento).
const CAMPO_LENTO_MS = 20_000

const TIPOS_IGNORADOS = new Set(['hidden', 'submit', 'button', 'reset', 'image', 'checkbox', 'radio', 'file'])

// Pantallas del alta. /estado, /consultar, /acceso, /terminos son de quien ya
// tiene solicitud o de paso: irse de ahí no es abandonar el funnel.
const PANTALLAS_FUNNEL = new Set(['iniciar', 'verificar', 'cotizador', 'poliza'])

type Elemento = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
type Campo = { id: string; etiqueta?: string }

const esElementoDeCampo = (el: EventTarget | null): el is Elemento =>
  el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement

// Campo: id estable y el texto de su <label>, pasados por campoSeguro (en salud
// se reducen a genéricos). Nunca se lee el valor ni el placeholder.
function campoDe(el: EventTarget | null, incluirArchivos = false): Campo | null {
  if (!esElementoDeCampo(el)) return null
  if (el instanceof HTMLInputElement && TIPOS_IGNORADOS.has(el.type) && !(incluirArchivos && el.type === 'file')) {
    return null
  }
  // Sin id estable ni name (useId de React, solo aria-label): mismo nombre que le
  // pone el tracker de clics (campo:/desplegable:<etiqueta>), así se cruzan.
  const nombre = etiquetaDeCampo(el)
  const crudo =
    idEstable(el) || (nombre ? `${el instanceof HTMLSelectElement ? 'desplegable' : 'campo'}:${slug(nombre)}` : '')
  if (!crudo) return null
  const { campo, etiqueta } = campoSeguro(crudo, nombre)
  return { id: campo, etiqueta }
}

/**
 * Tracking de interacción del funnel (Clarity + base de la app):
 *  - click: cada click en botones, enlaces, opciones, casillas y desplegables;
 *    click_sin_accion: sobre algo que no es clickeable (ver lib/analytics-dom.ts);
 *  - campo: al salir de cada campo, cuánto tiempo tuvo el foco y cómo quedó
 *    (completado, corregido, vacío, con error, sin cambios). El valor se compara
 *    en memoria y NUNCA se envía. Los archivos cargados, como «archivo_cargado»;
 *  - campo_lento: campos que tuvieron el foco más de 20 s (también etiqueta Clarity);
 *  - abandono: al cerrar / salir de la página sin haber generado la solicitud,
 *    con la pantalla y el último campo tocado. Best-effort: en mobile el
 *    navegador puede matar la pestaña sin avisar;
 *  - pestana_oculta: pantalla en la que la persona se fue a otra app/pestaña.
 */
export function FieldTracker() {
  useEffect(() => {
    // Estado del campo con foco: valor al entrar (sólo en memoria, para saber si
    // lo completó o lo corrigió) y en qué pantalla estaba.
    // pausa: la ventana perdió el foco (otra pestaña/app) con el campo enfocado.
    let actual: (Campo & { el: Elemento; desde: number; inicial: string; pantalla: string; pausa?: number }) | null =
      null
    // Último campo tocado y en qué pantalla (las navegaciones del funnel son de
    // cliente: el componente vive entre pantallas).
    let ultimo: (Campo & { pantalla: string }) | null = null

    const onFocusIn = (e: FocusEvent) => {
      const campo = campoDe(e.target)
      if (!campo) return
      const el = e.target as Elemento
      // Volvió a la pestaña con el mismo campo: sigue el mismo foco, sin contar el tiempo afuera.
      if (actual?.pausa && actual.el === el) {
        actual.desde += Date.now() - actual.pausa
        actual.pausa = undefined
        return
      }
      if (actual?.pausa) cerrarCampo()
      const pantalla = pantallaActual()
      actual = { ...campo, el, desde: Date.now(), inicial: el.value, pantalla }
      ultimo = { ...campo, pantalla }
    }

    const onFocusOut = (e: FocusEvent) => {
      const campo = campoDe(e.target)
      if (!campo || !actual || actual.id !== campo.id) return
      if (!document.hasFocus()) {
        actual.pausa = Date.now()
        return
      }
      cerrarCampo()
    }

    // inmediato: la página se está cerrando y no hay tiempo de esperar a React.
    function cerrarCampo(inmediato = false) {
      if (!actual) return
      const { el, desde, inicial, pantalla, pausa } = actual
      const campo: Campo = { id: actual.id, etiqueta: actual.etiqueta }
      actual = null
      const salida = pausa ?? Date.now()
      const ms = salida - desde
      if (ms > CAMPO_LENTO_MS) {
        clarity('set', 'campo_lento', `${pantalla}:${campo.id}`)
        registrarEvento('campo_lento', { pantalla, campo: campo.id, etiqueta: campo.etiqueta, valor: ms })
      }
      if (esCampoSaludProtegido(campo.id)) return
      // El aria-invalid lo actualiza React después del blur: se lee un instante después.
      const registrar = () => {
        const lleno = el.value.trim() !== ''
        const cambio = el.value !== inicial
        const estado =
          el.getAttribute('aria-invalid') === 'true'
            ? 'con_error'
            : !lleno
              ? 'vacio'
              : !cambio
                ? 'sin_cambios'
                : inicial.trim() !== ''
                  ? 'corregido'
                  : 'completado'
        registrarEvento('campo', { pantalla, campo: campo.id, etiqueta: campo.etiqueta, valor: ms, motivo: estado, t: salida })
      }
      if (inmediato) registrar()
      else setTimeout(registrar, 80)
    }

    const onChange = (e: Event) => {
      if (!(e.target instanceof HTMLInputElement) || e.target.type !== 'file' || !e.target.files?.length) return
      const campo = campoDe(e.target, true)
      if (campo) registrarEvento('campo', { campo: campo.id, etiqueta: campo.etiqueta, motivo: 'archivo_cargado' })
    }

    const onClick = (e: MouseEvent) => {
      const click = describirClick(e.target)
      if (!click) return
      const posicion = posicionDelClick(e, click.ancla)
      if (!click.accion) registrarEvento('click_sin_accion', { etiqueta: click.etiqueta, campo: click.campo, ...posicion })
      else registrarEvento('click', { campo: click.campo, etiqueta: click.etiqueta, motivo: click.tipo, ...posicion })
    }

    const onVisibility = () => {
      if (document.visibilityState !== 'hidden') return
      const pantalla = pantallaActual()
      clarity('set', 'pestana_oculta', pantalla)
      registrarEvento('pestana_oculta', { pantalla })
      vaciarEventos(true)
    }

    const onPageHide = () => {
      cerrarCampo(true)
      const pantalla = pantallaActual()
      if (funnelCompleto() || !PANTALLAS_FUNNEL.has(pantalla.split(':')[0])) {
        vaciarEventos(true)
        return
      }
      const campo = ultimo?.pantalla === pantalla ? ultimo : null
      if (campo) clarity('set', 'abandono_campo', `${pantalla}:${campo.id}`)
      trackEvent('abandono', { pantalla, campo: campo?.id, etiqueta: campo?.etiqueta })
      vaciarEventos(true)
    }

    document.addEventListener('focusin', onFocusIn)
    document.addEventListener('focusout', onFocusOut)
    document.addEventListener('change', onChange, true)
    // Fase de captura: se registra antes de que el botón cambie de pantalla.
    document.addEventListener('click', onClick, true)
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', onPageHide)
    return () => {
      document.removeEventListener('focusin', onFocusIn)
      document.removeEventListener('focusout', onFocusOut)
      document.removeEventListener('change', onChange, true)
      document.removeEventListener('click', onClick, true)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', onPageHide)
    }
  }, [])

  return null
}
