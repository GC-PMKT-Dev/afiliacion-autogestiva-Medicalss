// Describe clicks y campos del funnel para la pestaña «Mapa de calor», sin datos
// personales:
//  - nunca se lee el valor de un campo ni la opción elegida (desplegables, Sí/No);
//  - el texto de los elementos se toma sin lo que esté en zonas protegidas
//    (data-clarity-mask: salud, nombres, DNI, documentos…);
//  - un click dentro de una zona protegida se registra como «área protegida».
import { campoSeguro, limpiarEtiqueta } from './analytics'

const PROTEGIDO = '[data-clarity-mask]'
const INTERACTIVO = [
  'a[href]',
  'button',
  '[role="button"]',
  '[role="tab"]',
  '[role="option"]',
  '[role="menuitem"]',
  '[role="checkbox"]',
  '[role="radio"]',
  '[role="switch"]',
  '[data-cta]',
  'summary',
  'label',
  'input',
  'select',
  'textarea',
].join(',')
// Controles de elección: su texto ES la opción elegida (no se guarda).
const OPCION = '[aria-pressed],[aria-checked],[role="option"],[role="radio"],[role="checkbox"],[role="switch"]'

// Campos de salud reducidos a genéricos por campoSeguro: no se registran.
const SALUD_GENERICO = /^salud-(titular|integrante)-(detalle|menstruacion|pregunta)$/

export const esCampoSaludProtegido = (campo: string) => SALUD_GENERICO.test(campo)

// Ids automáticos de React (useId): ":r1:" / "«r1»" (React 18) y "_r_4_" (React 19).
// Cambian entre builds, así que no sirven como nombre de campo.
const ID_AUTOMATICO = /^([:«]|_r_)/

/** id estable del control (el propio si no es automático; si no, su name). */
export const idEstable = (el: Element) =>
  el.id && !ID_AUTOMATICO.test(el.id) ? el.id : (el as HTMLInputElement).name || ''

export const slug = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60)

/** Texto visible del elemento, sin lo que está en zonas protegidas ni en desplegables. */
export function textoVisible(el: Element): string {
  let texto = ''
  el.childNodes.forEach((n) => {
    if (n.nodeType === 3) texto += n.textContent ?? ''
    else if (n.nodeType === 1) {
      const hijo = n as Element
      if (hijo.hasAttribute('data-clarity-mask') || hijo.tagName === 'SELECT' || hijo.tagName === 'OPTION') return
      texto += ` ${textoVisible(hijo)}`
    }
  })
  return texto.replace(/\s+/g, ' ').trim()
}

/**
 * Nombre de un campo: su <label> (asociado o el más cercano), aria-label o
 * aria-labelledby. Es texto de la interfaz, no lo que cargó la persona.
 */
export function etiquetaDeCampo(el: Element): string | undefined {
  const asociada = (el as HTMLInputElement).labels?.[0]
  if (asociada) return limpiarEtiqueta(textoVisible(asociada))
  const aria = el.getAttribute('aria-label')
  if (aria) return limpiarEtiqueta(aria)
  const ref = el.getAttribute('aria-labelledby')?.split(' ')[0]
  const refEl = ref ? document.getElementById(ref) : null
  if (refEl) return limpiarEtiqueta(textoVisible(refEl))
  // Las etiquetas del funnel no usan htmlFor: el <label> hermano más cercano.
  let p = el.parentElement
  for (let i = 0; p && i < 3; i++, p = p.parentElement) {
    const label = p.querySelector('label, legend')
    if (label && !label.contains(el)) return limpiarEtiqueta(textoVisible(label))
  }
  return undefined
}

/** Nombre del grupo de un control de elección (no la opción). */
function etiquetaDeGrupo(el: Element): string | undefined {
  const grupo = el.closest('[role="radiogroup"],[role="group"],[role="listbox"],fieldset')
  if (grupo) {
    const aria = grupo.getAttribute('aria-label')
    if (aria) return limpiarEtiqueta(aria)
    const legend = grupo.querySelector('legend')
    if (legend) return limpiarEtiqueta(textoVisible(legend))
  }
  return etiquetaDeCampo(el)
}

export interface Click {
  /** false: click sobre algo no clickeable (texto, imagen, fondo). */
  accion: boolean
  campo?: string
  etiqueta?: string
  tipo?: string
  /**
   * Elemento contra el que se mide la posición del clic (mapa visual): el control
   * tocado o, en un click sin acción, el bloque con data-mapa / id más cercano.
   * null en zonas protegidas: ahí la posición podría delatar la respuesta (Sí/No).
   */
  ancla?: Element | null
}

/** Bloque con nombre para el mapa visual: data-mapa o, si no, el ancestro con id estable más cercano. */
function anclaDe(target: Element): Element | null {
  for (let el: Element | null = target; el && el !== document.body; el = el.parentElement) {
    if (el.hasAttribute('data-mapa') || idEstable(el)) return el
  }
  return null
}
const claveAncla = (el: Element) => `ancla:${slug(el.getAttribute('data-mapa') || idEstable(el)) || 'bloque'}`

/** Qué se clickeó. null = no registrar (p. ej. un <label> que reenvía el click a su campo). */
export function describirClick(target: EventTarget | null): Click | null {
  if (!(target instanceof Element)) return null
  const el = target.closest(INTERACTIVO)
  const protegido = !!target.closest(PROTEGIDO)

  if (!el) {
    // Click "muerto": se guarda el texto corto clickeado (para ver qué parece
    // clickeable y no lo es), salvo en zonas protegidas.
    const texto = protegido ? undefined : limpiarEtiqueta(textoVisible(target).slice(0, 80))
    const ancla = protegido ? null : anclaDe(target)
    return {
      accion: false,
      etiqueta: texto && texto.length <= 60 ? texto : undefined,
      campo: ancla ? claveAncla(ancla) : undefined,
      ancla,
    }
  }

  // Un <label> con control asociado reenvía el click al campo: se cuenta ése.
  if (el.tagName === 'LABEL' && (el as HTMLLabelElement).control) return null

  const tag = el.tagName
  const tipoInput = tag === 'INPUT' ? (el as HTMLInputElement).type : ''
  const esCampo = (tag === 'INPUT' && !['checkbox', 'radio', 'button', 'submit', 'reset', 'file'].includes(tipoInput)) || tag === 'TEXTAREA'
  const esOpcion = el.matches(OPCION) || tipoInput === 'radio' || !!el.closest('[role="listbox"]')
  const tipo = esCampo
    ? 'campo'
    : tag === 'SELECT'
      ? 'desplegable'
      : tipoInput === 'checkbox'
        ? 'casilla'
        : esOpcion
          ? 'opcion'
          : el.hasAttribute('data-cta')
            ? 'cta'
            : tag === 'A'
              ? 'enlace'
              : tipoInput === 'file'
                ? 'archivo'
                : 'boton'

  if (protegido) {
    // Salud / datos personales: sin decir qué botón ni qué respuesta.
    return {
      accion: true,
      campo: tipo === 'opcion' ? 'protegido:respuesta' : `protegido:${tipo}`,
      etiqueta: tipo === 'opcion' ? 'Respuesta en un área protegida' : 'Elemento de un área protegida',
      tipo,
      ancla: null,
    }
  }

  const id = idEstable(el)

  if (tipo === 'campo' || tipo === 'desplegable' || tipo === 'casilla' || tipo === 'archivo') {
    const nombre = tipo === 'casilla' ? limpiarEtiqueta(textoVisible((el as HTMLInputElement).labels?.[0] ?? el)) : etiquetaDeCampo(el)
    const c = id ? campoSeguro(id, nombre) : { campo: `${tipo}:${slug(nombre ?? tipo)}`, etiqueta: nombre }
    return { accion: true, campo: c.campo, etiqueta: c.etiqueta, tipo, ancla: el }
  }

  if (tipo === 'opcion') {
    const grupo = etiquetaDeGrupo(el)
    return {
      accion: true,
      campo: id ? campoSeguro(id).campo : `opcion:${slug(grupo ?? 'opcion')}`,
      etiqueta: grupo ? `${grupo} (opción)` : 'Opción',
      tipo,
      ancla: el,
    }
  }

  const texto = limpiarEtiqueta(el.getAttribute('aria-label') || textoVisible(el) || el.getAttribute('title'))
  const campo = id
    ? campoSeguro(id).campo
    : el.hasAttribute('data-cta')
      ? `cta:${slug(el.getAttribute('data-cta') || texto || 'cta')}`
      : `${tipo}:${slug(texto || tag.toLowerCase()) || tag.toLowerCase()}`
  return { accion: true, campo, etiqueta: texto, tipo, ancla: el }
}

/**
 * Dónde cayó el clic, en milésimos (0–1000) dentro de su ancla, más el ancho de la
 * pantalla. Así el punto se dibuja sobre el mismo botón o campo de la captura aunque
 * el celular sea más ancho o más angosto. Sin ancla: relativo a la página entera.
 */
export function posicionDelClick(e: MouseEvent, ancla?: Element | null): { px?: number; py?: number; w?: number } {
  if (ancla === null) return {} // zona protegida
  // Clic hecho con el teclado (Enter / espacio): no hay una posición real.
  if (e.detail === 0 && e.clientX === 0 && e.clientY === 0) return {}
  const mil = (v: number) => Math.max(0, Math.min(1000, Math.round(v * 1000)))
  const w = Math.round(window.innerWidth)
  if (ancla) {
    const r = ancla.getBoundingClientRect()
    if (r.width > 0 && r.height > 0) return { px: mil((e.clientX - r.left) / r.width), py: mil((e.clientY - r.top) / r.height), w }
  }
  const doc = document.documentElement
  return { px: mil(e.clientX / doc.clientWidth), py: mil((e.clientY + window.scrollY) / doc.scrollHeight), w }
}

export interface CajaMapa {
  clave: string
  x: number
  y: number
  w: number
  h: number
}

/**
 * Caja de cada elemento de la pantalla con la MISMA clave que usa el tracker. La usa
 * el script de capturas del mapa visual (testing-setup/capturas) vía window.__mapaClaves.
 * Las zonas protegidas no se incluyen.
 */
export function mapaClaves(): { ancho: number; alto: number; elementos: CajaMapa[] } {
  const vistas = new Set<string>()
  const elementos: CajaMapa[] = []
  const agregar = (clave: string | undefined, el: Element) => {
    if (!clave || vistas.has(clave) || clave.startsWith('protegido:')) return
    const r = el.getBoundingClientRect()
    const cs = getComputedStyle(el)
    // Lo oculto o transparente no se ve en la captura (p. ej. una barra flotante escondida).
    if (r.width < 2 || r.height < 2 || cs.visibility === 'hidden' || cs.display === 'none' || cs.opacity === '0' || cs.pointerEvents === 'none') return
    vistas.add(clave)
    elementos.push({
      clave,
      x: Math.round(r.left + window.scrollX),
      y: Math.round(r.top + window.scrollY),
      w: Math.round(r.width),
      h: Math.round(r.height),
    })
  }
  document.querySelectorAll(INTERACTIVO).forEach((el) => {
    const c = describirClick(el)
    if (c?.accion) agregar(c.campo, el)
  })
  document.querySelectorAll('[data-mapa]').forEach((el) => agregar(claveAncla(el), el))
  document.querySelectorAll('[id]').forEach((el) => {
    if (idEstable(el) && !el.matches(INTERACTIVO) && !el.closest(PROTEGIDO)) agregar(claveAncla(el), el)
  })
  const doc = document.documentElement
  return { ancho: doc.scrollWidth, alto: doc.scrollHeight, elementos }
}

if (typeof window !== 'undefined') {
  ;(window as unknown as { __mapaClaves?: typeof mapaClaves }).__mapaClaves = mapaClaves
}
