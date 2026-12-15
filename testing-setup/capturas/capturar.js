#!/usr/bin/env node
// Capturas de cada paso del funnel para la pestaña «Mapa visual» del admin.
//
// Recorre el funnel de TESTING con datos de prueba (el código de WhatsApp se
// completa solo en testing) y, en cada paso, guarda para celular (390 px) y
// computadora (1440 px):
//   <pantalla>-<celular|computadora>.png   la página completa
//   <pantalla>-<celular|computadora>.json  la caja de cada botón / campo / bloque,
//                                          con la MISMA clave que manda el tracker
// en backend/uploads/mapa-visual/ (el backend las sirve sólo al master).
//
// Mientras corre NO ensucia nada: los eventos del mapa de calor y Clarity se
// cortan, el borrador de la solicitud no se guarda (Integrantes, Salud y Resumen
// se abren con un borrador de ejemplo que sólo existe en el navegador) y al final
// se borra el cliente / prospecto de prueba (limpiar.js).
//
// Uso (ver testing-setup/README.md):
//   cd testing-setup/capturas && npm install && node capturar.js
// Variables opcionales:
//   CAPTURAS_BASE      front a recorrer (def. http://127.0.0.1:4022/afiliaciones-venta-autogestiva)
//   CAPTURAS_DIR       carpeta de salida (def. backend/uploads/mapa-visual)
//   CAPTURAS_TELEFONO  teléfono de prueba (def. 1155550197; no tiene que ser de nadie)
//   CHROME             navegador (def. /snap/bin/chromium)

const fs = require('fs')
const os = require('os')
const path = require('path')
const { execFileSync } = require('child_process')
const puppeteer = require('puppeteer-core')

const BASE = (process.env.CAPTURAS_BASE || 'http://127.0.0.1:4022/afiliaciones-venta-autogestiva').replace(/\/$/, '')
const SALIDA = process.env.CAPTURAS_DIR || path.join(__dirname, '../../backend/uploads/mapa-visual')
const TELEFONO = process.env.CAPTURAS_TELEFONO || '1155550197'
const CHROME = process.env.CHROME || '/snap/bin/chromium'
const DISPOSITIVOS = { celular: 390, computadora: 1440 }
// La vista queda en 900 px de alto y se captura la página entera por fuera de la
// pantalla: estirar la vista agrandaría los bloques que miden «una pantalla».
const ALTO_VISTA = 900
const ALTO_MAX = 14000 // tope de la captura (px de página)

const espera = (ms) => new Promise((r) => setTimeout(r, ms))
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a)

// Datos de ejemplo para Integrantes / Salud / Resumen (sólo viven en el navegador).
// Un hijo en la cotización: así Cotizador, Integrantes y Salud muestran también los
// campos de un integrante (en la analítica todos suman como «int-integrante-…»).
const HIJO_EJEMPLO = {
  id: 'int-ejemplo1',
  nombre: 'Hijo',
  apellido: 'Ejemplo',
  vinculo: 'hijo/a',
  dni: '52111333',
  cuil: '20521113333',
  fecha_nacimiento: '2018-03-10',
  edad: '8',
  edadCotizada: '8',
  sexo: 'masculino',
  nacionalidad: 'Argentina',
  email: '',
  peso: '30',
  altura: '130',
}

const DATOS_EJEMPLO = {
  dni: '30111222',
  cuil: '20301112220',
  fecha_nacimiento: '1991-03-15', // acorde a la edad cotizada (35)
  sexo: 'masculino',
  email: 'prueba@example.com',
  estado_civil: 'soltero',
  nacionalidad: 'Argentina',
  direccion: 'Av. Ejemplo',
  numero: '1234',
  cod_postal: '1414',
  peso: '75',
  altura: '175',
}

async function main() {
  fs.mkdirSync(SALIDA, { recursive: true })
  // Perfil nuevo en cada corrida (sin sesión ni datos de antes). El Chromium de snap
  // sólo puede leer dentro de ~/snap/chromium.
  const raizPerfil = CHROME.includes('/snap/') ? path.join(os.homedir(), 'snap/chromium/common') : os.tmpdir()
  fs.mkdirSync(raizPerfil, { recursive: true })
  const perfil = fs.mkdtempSync(path.join(raizPerfil, 'mapa-visual-'))

  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    // disable-web-security: el front local llama a la API de testing de otro origen.
    args: ['--no-sandbox', '--disable-web-security', `--user-data-dir=${perfil}`, '--lang=es-AR'],
  })
  const estado = { borrador: null, ultimoGuardado: null, codigo: null, cotizacionId: null, generadas: [] }
  try {
    const imagenDni = await armarImagenDni(browser)
    const page = await browser.newPage()
    await page.setViewport({ width: DISPOSITIVOS.computadora, height: ALTO_VISTA })
    // Sin animaciones de entrada: todo queda a la vista en la captura.
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
    await prepararIntercepcion(page, estado, imagenDni)

    // ── Landing ──────────────────────────────────────────────────────────────
    await page.goto(`${BASE}/autogestion`, { waitUntil: 'networkidle2', timeout: 60000 })
    await capturar(page, 'landing', estado)

    // ── Inicio ───────────────────────────────────────────────────────────────
    await page.goto(`${BASE}/autogestion/iniciar`, { waitUntil: 'networkidle2', timeout: 60000 })
    await page.waitForSelector('#nombre')
    await capturar(page, 'iniciar', estado)
    await page.type('#nombre', 'Prueba')
    await page.type('#apellido', 'Mapa Visual')
    await page.type('#telefono', TELEFONO)
    await elegirLocalidad(page)
    await page.click('button[type="submit"]')
    await clickPorTexto(page, 'button', 'Sí, enviar código', 10000)
    await page.waitForFunction(() => location.pathname.endsWith('/verificar'), { timeout: 30000 })

    // ── Código de verificación ────────────────────────────────────────────────
    // El código de testing no llega a la pantalla (ver prepararIntercepcion): se
    // captura como la ve la gente y después se escribe a mano.
    await page.waitForSelector('#codigo')
    await capturar(page, 'verificar', estado)
    const codigo = await page.evaluate(() => window.__codigoTesting || null)
    if (!codigo) throw new Error('El backend no devolvió el código de testing (¿es el entorno de testing?)')
    await page.type('#codigo', codigo)
    await page.waitForFunction(() => location.pathname.endsWith('/cotizador'), { timeout: 30000 })

    // ── Cotizador (con los planes a la vista) ────────────────────────────────
    await page.waitForSelector('form input[type="number"]')
    await espera(1500)
    const edad = await page.$('form input[type="number"]')
    await edad.click({ clickCount: 3 })
    await edad.type('35')
    await page.waitForFunction(() => {
      const s = [...document.querySelectorAll('form select')].find((x) => [...x.options].some((o) => /pagar/i.test(o.text)))
      return s && !s.disabled && s.options.length > 1
    }, { timeout: 20000 })
    await page.evaluate(() => {
      const s = [...document.querySelectorAll('form select')].find((x) => [...x.options].some((o) => /pagar/i.test(o.text)))
      const valor = [...s.options].find((o) => o.value).value
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, valor)
      s.dispatchEvent(new Event('change', { bubbles: true }))
    })
    await clickPorTexto(page, 'button', 'Agregar', 5000)
    await page.waitForSelector('input[placeholder="Nombre"]')
    await page.type('input[placeholder="Nombre"]', HIJO_EJEMPLO.nombre)
    await page.type('input[placeholder="0"]', HIJO_EJEMPLO.edad)
    await clickPorTexto(page, 'button', 'Ver planes disponibles', 10000)
    await page.waitForFunction(() => [...document.querySelectorAll('button')].some((b) => b.textContent.includes('Elegir plan')), { timeout: 30000 })
    await capturar(page, 'cotizador', estado)
    await clickPorTexto(page, 'button', 'Elegir plan', 5000)
    await page.waitForFunction(() => location.pathname.endsWith('/poliza'), { timeout: 30000 })
    estado.cotizacionId = await page.evaluate(() => new URLSearchParams(location.search).get('cotizacion_id'))

    // ── Solicitud · Datos (lo que ve la persona al llegar) ───────────────────
    await esperarPaso(page, 'Datos')
    await capturar(page, 'poliza:datos', estado)

    // ── Solicitud · Integrantes (borrador de ejemplo en el paso 2) ───────────
    // Nombre, teléfono y localidad salen de la cuenta de prueba al restaurar el borrador.
    estado.borrador = borradorEjemplo(estado.cotizacionId, 2, { datosPersonales: DATOS_EJEMPLO, integrantes: [HIJO_EJEMPLO] })
    // desde=terminos: sin el aviso de «Retomaste tu solicitud».
    await page.goto(`${BASE}/autogestion/poliza?cotizacion_id=${estado.cotizacionId}&desde=terminos`, { waitUntil: 'networkidle2' })
    await esperarPaso(page, 'Integrantes')
    await capturar(page, 'poliza:integrantes', estado)

    // ── Solicitud · Salud: «Siguiente» arma la declaración del titular ───────
    estado.ultimoGuardado = null
    await clickPorTexto(page, 'button', 'Siguiente', 5000)
    await esperarPaso(page, 'Salud')
    await capturar(page, 'poliza:salud', estado)

    // ── Solicitud · Resumen: la misma declaración, contestada «No» ───────────
    const guardado = await esperarGuardado(estado, (d) => d?.step === 3 && Array.isArray(d.salud) && d.salud.length > 0)
    estado.borrador = borradorEjemplo(estado.cotizacionId, 4, {
      datosPersonales: guardado.datosPersonales,
      integrantes: guardado.integrantes,
      salud: guardado.salud.map(saludContestada),
      terminosAceptados: false,
    })
    await page.goto(`${BASE}/autogestion/poliza?cotizacion_id=${estado.cotizacionId}&desde=terminos`, { waitUntil: 'networkidle2' })
    await esperarPaso(page, 'Resumen')
    await capturar(page, 'poliza:resumen', estado)

    log(`Listo: ${estado.generadas.length} capturas en ${SALIDA}`)
  } finally {
    await browser.close().catch(() => {})
    fs.rmSync(perfil, { recursive: true, force: true })
    limpiarCliente()
  }
}

/** Corta todo lo que dejaría rastro y simula el borrador de la solicitud. */
async function prepararIntercepcion(page, estado, imagenDni) {
  // El código de testing que guarda /iniciar no llega a la pantalla de verificación
  // (si llegara, se completa solo y aparece el aviso amarillo de testing).
  await page.evaluateOnNewDocument(() => {
    // Secciones plegables de la solicitud abiertas (components/autogestion/poliza/fields.tsx).
    window.__mapaVisualCaptura = true
    // Los eventos del mapa de calor no salen de la página: al cerrarse, el tracker
    // usa sendBeacon / fetch keepalive, que la intercepción de abajo no siempre ve.
    const esEvento = (u) => String(u && (u.url || u)).includes('/public/funnel-eventos')
    const beacon = navigator.sendBeacon && navigator.sendBeacon.bind(navigator)
    navigator.sendBeacon = (url, datos) => (esEvento(url) ? true : beacon(url, datos))
    const fetchOriginal = window.fetch.bind(window)
    window.fetch = (url, opciones) => (esEvento(url) ? Promise.resolve(new Response(null, { status: 204 })) : fetchOriginal(url, opciones))
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = function (clave, valor) {
      if (clave === 'cliente_otp_testing') {
        window.__codigoTesting = valor
        return
      }
      return original.call(this, clave, valor)
    }
  })
  await page.setRequestInterception(true)
  page.on('request', (r) => {
    const url = r.url()
    const metodo = r.method()
    const json = (status, body) =>
      r.respond({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) })

    // Analítica: nada de la prueba llega al mapa de calor ni a Clarity.
    if (url.includes('/public/funnel-eventos')) return r.respond({ status: 204, headers: { 'access-control-allow-origin': '*' } })
    if (/clarity\.ms|googletagmanager|google-analytics|facebook\.(net|com)|doubleclick/.test(url)) return r.abort()
    if (url.includes('socket.io')) return r.abort()

    // Borrador de la solicitud: nunca se guarda en el servidor.
    const borrador = url.match(/\/clientes\/borrador(\/documentos(?:\/(\d+))?)?(\?.*)?$/)
    if (borrador) {
      const [, docs, docId, query] = borrador
      if (docs && docId && metodo === 'GET') return r.respond({ status: 200, contentType: 'image/jpeg', body: imagenDni })
      if (docs && metodo === 'POST') return json(200, { documento: { id: Date.now() % 100000, slot: 'x', nombre_original: 'dni.jpg', tipo_mime: 'image/jpeg', tamano_bytes: imagenDni.length } })
      if (docs) return json(200, { ok: true })
      if (metodo === 'GET' && query && query.includes('resumen')) return json(200, { borrador: null })
      if (metodo === 'GET') return json(200, { borrador: estado.borrador })
      if (metodo === 'PUT') {
        try {
          estado.ultimoGuardado = JSON.parse(r.postData() || '{}').datos || null
        } catch {}
        return json(200, { ok: true })
      }
      return json(200, { ok: true })
    }
    // Por las dudas: la prueba nunca genera una solicitud real.
    if (/\/clientes\/polizas/.test(url) && metodo !== 'GET') return json(400, { message: 'Bloqueado por el script de capturas' })
    return r.continue()
  })
}

/** Captura la página entera en celular y computadora + las cajas de cada elemento. */
async function capturar(page, pantalla, estado) {
  const archivo = pantalla.replace(/:/g, '_')
  for (const [nombre, ancho] of Object.entries(DISPOSITIVOS)) {
    await page.setViewport({ width: ancho, height: ALTO_VISTA })
    await page.evaluate(() => window.scrollTo(0, 0))
    await espera(1200) // reflow al nuevo ancho
    // Se recorre la página de a una pantalla (imágenes diferidas) y se vuelve arriba.
    await page.evaluate(async (paso) => {
      const css = document.createElement('style')
      css.id = 'mapa-visual-captura'
      css.textContent = '.section--defer{content-visibility:visible!important}'
      if (!document.getElementById(css.id)) document.head.appendChild(css)
      for (let y = 0; y < document.documentElement.scrollHeight; y += paso) {
        window.scrollTo(0, y)
        await new Promise((r) => setTimeout(r, 120))
      }
      window.scrollTo(0, 0)
    }, Math.round(ALTO_VISTA * 0.8))
    await espera(900)
    const alto = Math.min(ALTO_MAX, await page.evaluate(() => document.documentElement.scrollHeight))
    const cajas = await page.evaluate(() => (typeof window.__mapaClaves === 'function' ? window.__mapaClaves() : null))
    if (!cajas) throw new Error(`La página «${pantalla}» no tiene window.__mapaClaves: el front todavía no tiene el tracker nuevo (rebuild)`)
    await page.screenshot({
      path: path.join(SALIDA, `${archivo}-${nombre}.png`),
      clip: { x: 0, y: 0, width: ancho, height: alto },
      captureBeyondViewport: true,
    })
    const salida = {
      pantalla,
      dispositivo: nombre === 'celular' ? 'mobile' : 'desktop',
      ancho,
      alto,
      generado: new Date().toISOString(),
      elementos: cajas.elementos.filter((e) => e.y < alto && e.y + e.h > 0 && e.x + e.w > 0 && e.x < ancho),
    }
    fs.writeFileSync(path.join(SALIDA, `${archivo}-${nombre}.json`), JSON.stringify(salida))
    estado.generadas.push(`${archivo}-${nombre}`)
    log(`${pantalla} · ${nombre}: ${ancho}×${alto}, ${salida.elementos.length} elementos`)
  }
  await page.setViewport({ width: DISPOSITIVOS.computadora, height: ALTO_VISTA })
  await espera(500)
}

async function elegirLocalidad(page) {
  const campo = await page.$('input[placeholder^="Empezá a escribir"]')
  if (!campo) {
    // Sin Google Places: el desplegable del catálogo.
    await page.evaluate(() => {
      const s = document.querySelector('#localidad, select[name="localidad"]')
      if (!s) return
      const valor = [...s.options].find((o) => o.value)?.value
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, valor)
      s.dispatchEvent(new Event('change', { bubbles: true }))
    })
    return
  }
  await campo.type('Palermo', { delay: 60 })
  await page.waitForSelector('.pac-container .pac-item', { visible: true, timeout: 10000 })
  await espera(400)
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => !document.querySelector('button[type="submit"]')?.disabled, { timeout: 10000 })
  await espera(800)
}

async function clickPorTexto(page, selector, texto, timeout) {
  await page.waitForFunction(
    (sel, t) => [...document.querySelectorAll(sel)].some((b) => b.textContent.includes(t) && !b.disabled),
    { timeout },
    selector,
    texto,
  )
  await page.evaluate((sel, t) => [...document.querySelectorAll(sel)].find((b) => b.textContent.includes(t) && !b.disabled).click(), selector, texto)
}

async function esperarPaso(page, titulo) {
  await page.waitForFunction((t) => [...document.querySelectorAll('h2')].some((h) => h.textContent.trim() === t), { timeout: 30000 }, titulo)
  await espera(1200)
}

async function esperarGuardado(estado, condicion) {
  for (let i = 0; i < 40; i++) {
    if (condicion(estado.ultimoGuardado)) return estado.ultimoGuardado
    await espera(250)
  }
  throw new Error('La solicitud no armó la declaración de salud (no hubo autoguardado del paso 3)')
}

function borradorEjemplo(cotizacionId, step, datos) {
  const slots = ['titular:dni_frente', 'titular:dni_dorso', ...(datos.integrantes || []).flatMap((i) => [`int:${i.id}:dni_frente`, `int:${i.id}:dni_dorso`])]
  return {
    cotizacion_id: Number(cotizacionId),
    progreso: 50,
    updated_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
    datos: { version: 2, step, integrantes: [], salud: [], terminosAceptados: false, ...datos },
    documentos: slots.map((slot, i) => ({ id: 90001 + i, slot, nombre_original: `${slot.split(':')[1]}.jpg`, tipo_mime: 'image/jpeg', tamano_bytes: 48000 })),
  }
}

/** Declaración de salud de ejemplo contestada «No» en todo, sin cobertura anterior. */
function saludContestada(persona) {
  const cuestionario = Object.fromEntries(Object.entries(persona.cuestionario || {}).map(([id, item]) => [id, { ...item, respuesta: false }]))
  return { ...persona, cuestionario, cobertura: 'Ninguna', menstruacion: { ...(persona.menstruacion || {}), corresponde: 'no' } }
}

/** Foto de DNI de ejemplo para la vista previa de los documentos. */
async function armarImagenDni(browser) {
  const p = await browser.newPage()
  await p.setViewport({ width: 480, height: 300 })
  await p.setContent(
    '<div style="width:480px;height:300px;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#e8eef5,#cfd9e6);font:600 26px sans-serif;color:#5b6b80">DNI de ejemplo</div>',
  )
  const imagen = await p.screenshot({ type: 'jpeg', quality: 70 })
  await p.close()
  return Buffer.from(imagen)
}

/** Borra el cliente / prospecto de prueba (y lo asociado) en la base de testing. */
function limpiarCliente() {
  try {
    const salida = execFileSync(process.execPath, [path.join(__dirname, 'limpiar.js'), TELEFONO], {
      env: { ...process.env, NODE_PATH: path.join(__dirname, 'node_modules') },
      encoding: 'utf8',
    })
    log(salida.trim())
  } catch (err) {
    console.error(`No se pudo borrar el cliente de prueba (${TELEFONO}): borrarlo a mano desde el backoffice.`)
    console.error(err.stderr || err.message)
    process.exitCode = 1
  }
}

main().catch((err) => {
  console.error('Error:', err.message)
  process.exitCode = 1
})
