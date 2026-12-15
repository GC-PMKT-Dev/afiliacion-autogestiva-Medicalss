# Landings de autogestión — Medical's

Dos landing pages en HTML, CSS y JavaScript puro que replican el prototipo de
Figma Make de *Autogestiva Medical's*. Mismo diseño, mismo contenido, dos
canales de conversión distintos para poder testear uno contra otro.

| Variante | Carpeta | CTA | Destino |
|---|---|---|---|
| **A — WhatsApp** | `afiliacion-whatsapp/` | «Iniciar afiliación por WhatsApp» | `wa.me` con mensaje precargado |
| **B — 100% online** | `afiliacion-online/` | «Iniciar mi afiliación online» | cotizador web |

`index.html` en la raíz es un índice interno (`noindex`) para abrir cualquiera
de las dos; no se publica en el sitemap.

---

## 1. Antes de publicar — reemplazá esto

Son los cuatro únicos valores que hay que tocar. Están marcados con `⚠️` en el
código.

| Qué | Dónde | Valor actual (placeholder) |
|---|---|---|
| Número de WhatsApp | `afiliacion-whatsapp/index.html` — 10 `href` + `MEDICALS_CONFIG.waPhone` + el `potentialAction` del JSON-LD | `5491133509461` |
| URL del cotizador | `afiliacion-online/index.html` — 10 `href` + `MEDICALS_CONFIG.ctaUrl` + el `potentialAction` del JSON-LD | `https://autogestion.medicals.ar/cotizador/` |
| Dominio | `canonical`, `og:url`, `hreflang`, JSON-LD, `sitemap.xml`, `robots.txt`, `llms.txt` | `https://autogestion.medicals.ar` |
| Precios | bloque `.plan__price` de cada plan | `Desde $...` (tal cual el prototipo) |

Reemplazo rápido del dominio en todo el proyecto:

```bash
grep -rl "autogestion.medicals.ar" . --include="*.html" --include="*.xml" --include="*.txt" | xargs sed -i "s|autogestion.medicals.ar|TU-DOMINIO.com|g"
```

---

## 2. Estructura

Todo lo estático cuelga de `assets/`, agrupado primero por tipo y después —en
imágenes— por rol. Las dos landings comparten absolutamente todo: quien visite
las dos descarga los estáticos una sola vez.

```
.
├── .htaccess                         compresión, caché y cabeceras (Apache)
├── index.html                        índice interno (noindex)
├── afiliacion-whatsapp/index.html    variante A
├── afiliacion-online/index.html      variante B
│
├── assets/
│   ├── css/medicals.css              sistema de diseño (38 KB · 9,8 KB gzip)
│   ├── js/medicals.js                mejora progresiva (16 KB · 5,3 KB gzip)
│   ├── fonts/poppins-{400..800}.woff2   subset latin, 39 KB en total
│   └── img/
│       ├── brand/logo-medicals.webp  wordmark · 3,0 KB
│       ├── brand/favicon.svg · apple-touch-icon.png
│       ├── hero/hero-{760,1200}.{webp,jpg}
│       ├── content/salud-familia-{560,900}.{webp,jpg}
│       └── social/og-medicals.jpg    tarjeta social 1200×630
│
├── robots.txt · sitemap.xml
├── llms.txt                          resumen legible para agentes de IA
└── README.md                         no se sirve: el .htaccess lo bloquea
```

**Formatos.** Todas las fotos van en WebP con respaldo JPEG vía `<picture>`, y
el logo en WebP sin pérdida (3,0 KB, con transparencia). El favicon es SVG. El
único PNG que queda es `apple-touch-icon.png`, porque iOS sigue pidiéndolo así
para el ícono de pantalla de inicio.

Los JPEG **no se descargan nunca** en un navegador actual: sólo entran si el
visitante está en algo anterior a Safari 14 / iOS 14. Ocupan 172 KB en el FTP y
cero en la transferencia real. Los dejé por eso — si preferís no subirlos, hay
que sacar también las líneas `<img srcset>` de los dos `<picture>`, o esos
visitantes se quedan sin imagen.

| | WebP | Respaldo |
|---|---|---|
| Fondo del hero | 2,3 / 4,9 KB | JPEG 5,7 / 10,8 KB |
| Foto de la familia | 35 / 65 KB | JPEG 51 / 105 KB |
| Logo | 3,0 KB | — (WebP universal desde 2020) |

---

## 3. Desarrollo local

```bash
npx serve -l 4321 .
```

Y abrí <http://localhost:4321/>. No hay build, ni bundler, ni dependencias:
lo que ves en el repo es exactamente lo que se sirve.

### Publicar por FTP

Subís la carpeta entera al directorio público del servidor (`public_html`,
`www` o el que use tu hosting) y listo. No hay build, no hay dependencias, no
hay paso de compilación.

**Subí también el `.htaccess`.** Es un archivo oculto: en FileZilla hay que
activar *Servidor → Forzar mostrar archivos ocultos*, y en la mayoría de los
clientes hay una opción equivalente. Sin él el sitio funciona igual, pero se
sirve sin compresión y sin caché — que es justo lo que Lighthouse marca.

Ese archivo configura compresión (gzip/brotli), un año de caché para
`/assets/`, HTML siempre revalidado, las cabeceras de seguridad y el bloqueo del
README. Todo va dentro de `<IfModule>`: si el hosting no tiene alguno de esos
módulos, esa parte se ignora y el resto sigue andando.

Tres cosas a tener en cuenta:

- **Subí en modo binario** (o automático). En modo ASCII se corrompen las
  fuentes `.woff2` y las imágenes.
- Los archivos de `/assets/` **no llevan hash en el nombre** y van con un año de
  caché. Si más adelante cambiás una imagen o el CSS, renombrá el archivo
  (`medicals.v2.css`) o los visitantes seguirán viendo el viejo.
- `index.html` de la raíz es la página interna que lista las dos variantes. Si
  subís todo al raíz del dominio queda pública en `/`. Está en `noindex`, pero
  si no la querés ahí, no la subas.

---

## 4. Decisiones de diseño

El sistema de tokens de `assets/css/medicals.css` se extrajo 1:1 del prototipo
(colores, tipografías, espaciados, radios, sombras y curvas de animación).

**Tres desvíos deliberados**, todos por accesibilidad, y visualmente
imperceptibles:

| Token | Prototipo | Acá | Motivo |
|---|---|---|---|
| Fondo de los CTA | `#CE4A88` | `--brand-cta: #C4407E` | 4.24:1 → **4.79:1** con texto blanco (WCAG AA) |
| Texto en color de marca | `#CE4A88` | `--brand-text: #BE3A76` | 4.24:1 → **5.15:1** sobre blanco |
| Texto secundario | `#907A86` | `--muted: #7A6470` | 3.97:1 → **5.4:1** sobre blanco |

`--brand: #CE4A88` se mantiene exacto para todo lo que es relleno o decoración
(puntos, iconos, barras de plan, gradientes), donde el contraste no aplica.

Otros ajustes menores:

- Se corrigió «afiliandote» → «afiliándote» en el hero (falta de tilde en el
  prototipo).
- El logo del header enlaza a `#hero`, no al sitio corporativo: en una landing
  de captación no conviene ofrecer una salida.

### El navbar

Medido elemento por elemento contra el prototipo. El corte está en **768 px**
(verificado a 767 → hamburguesa y 768 → nav en línea, con tiempo de asentamiento
para descartar el *debounce* del resize del prototipo).

**≥ 768 px** — tres items repartidos con `space-between` dentro del contenedor
de 1152 px: logo · nav · CTA.

| | |
|---|---|
| Enlaces | 14 px, peso 500, `#505353`, `padding: 4px 0`, `gap: 28px` |
| Hover | `#CE4A88` en el prototipo → `--brand-text` acá (contraste) |
| CTA | 13 px, `padding: 10px 20px`, radio 8 px |

**< 768 px** — logo + hamburguesa (caja de 38×32, barras de 22/16/22 px). El
panel ocupa la pantalla completa bajo el header, con los tres enlaces a
`18px 24px`, borde inferior en **los tres** (también el último, como el
prototipo) y el CTA a ancho completo con `padding: 28px 24px 0`.

La animación a «X» reproduce las transformadas exactas del prototipo:
`rotate(45deg) translate(5px, 5px)`, la barra del medio a `opacity: 0`, y
`rotate(-45deg) translate(5px, -5px)`.

Estados del header al hacer scroll, también del prototipo:

| | Sin scroll | Con scroll |
|---|---|---|
| Fondo | `rgba(255,255,255,.88)` | `rgba(255,255,255,.98)` |
| Borde inferior | transparente | `#EDE0EA` |
| Sombra | ninguna | `0 1px 10px rgba(28,21,32,.07)` |

**A 768 px exactos el CTA y los enlaces se parten en dos líneas.** No es un bug:
el prototipo hace exactamente lo mismo (medido: CTA de 59 px de alto, nav de
50 px). Si preferís que no pase, subí el breakpoint a `min-width: 860px` en las
dos reglas `@media` del bloque 6 de `medicals.css`.

### El logo

El prototipo usa `medicals_logo.png`, un archivo de **500×500 px** donde el
logotipo ocupa sólo la franja central (456×102 px de tinta). Al aplicarle
`height: 56px` daba una caja de 56×56 con un logotipo visible de apenas
**51×11 px**: se veía chico y la bajada «MEDICINA PARA TODOS» quedaba ilegible.

La imagen está **recortada a su caja de tinta** (456×102) y convertida a **WebP
sin pérdida con transparencia**. Eso permite agrandar el logotipo sin que la
caja desborde el header de 68 px, y de paso el archivo pasó de 10 KB (PNG
original) a **3,0 KB**. Hoy se muestra a **98×22 px**, casi el doble que el
prototipo.

```css
:root { --logo-h: 22px; }   /* alto real del wordmark; header y footer a la vez */
```

Por encima de ~34 px el logo empieza a apretar contra los bordes del header.

### La banda de beneficio: «−50%» y parallax

El prototipo mostraba **+50%**. Siendo un descuento corresponde **−50%**
(carácter `&minus;`, U+2212, que tiene el mismo ancho que los dígitos), así que
está cambiado en las dos capas: la cifra grande y la filigrana del fondo.

Sobre esa sección hay un parallax de **tres capas a distinta velocidad**, con
amplitudes que salen de custom properties en `.benefit`:

| Capa | Móvil | Escritorio | Extra |
|---|---|---|---|
| Filigrana del fondo | ±70 px | ±96 px | escala 1.10 → 0.94 |
| Cifra «−50%» | ±26 px | ±46 px | — |
| Halo radial | ±40 px | ±58 px | — |

El recorrido se mide sobre el paso completo de la sección por el viewport
(`animation-range: cover`), así que el movimiento es lento y continuo en vez de
un salto.

**Encima de eso, las dos cifras flotan solas**, sin depender del scroll: un
bucle de 15 s en la filigrana y otro de 11 s en la cifra, cada uno con su propio
recorrido de desplazamiento y una rotación de menos de un grado. Las duraciones
no son múltiplos entre sí, así que las dos capas nunca se sincronizan y el
movimiento no se lee como un bucle.

| Flotado | Amplitud móvil | Amplitud escritorio | Ciclo |
|---|---|---|---|
| Filigrana | 16 px | 24 px | 15 s |
| Cifra «−50%» | 11 px | 15 px | 11 s |

Los dos movimientos **se componen** en vez de pisarse: el parallax de scroll va
en la capa de afuera (`.benefit__watermark` / `.benefit__figure`) y el flotado
en una capa interna (`.benefit__drift`). Si los pusiera en el mismo elemento, la
segunda animación ganaría y la otra desaparecería, porque las dos escriben en
`transform`.

Cuando la sección sale de pantalla el flotado se pausa
(`animation-play-state: paused`), para no gastar batería animando algo que nadie
mira. Lo dispara un `IntersectionObserver`; si el JS no corre, simplemente sigue
animando.

**Cómo está hecho.** El camino principal son *scroll-driven animations* de CSS:
un `view-timeline` con nombre sobre `.benefit` y tres `@keyframes` que lo
consumen. El navegador las resuelve **en el compositor**, sin escuchar el scroll
ni tocar el hilo principal — es la diferencia entre un parallax fluido y uno que
tironea. Donde no existan (Safari, sobre todo), `medicals.js` replica el mismo
movimiento con `requestAnimationFrame`, leyendo **las mismas** custom properties
para no tener dos fuentes de verdad, y sólo mientras la sección está en pantalla.

Todo va dentro de `@media (prefers-reduced-motion: no-preference)`: quien pidió
menos movimiento no ve ningún desplazamiento.

Para ajustar la intensidad, tocá las variables en el bloque 12 de
`assets/css/medicals.css`:

```css
.benefit {
  --pl-deep: 70px; --pl-mid: 26px; --pl-glow: 40px;  /* parallax de scroll */
  --fl-a: 16px;    --fl-b: 11px;                     /* flotado continuo    */
}
```

Esa sección ya no lleva `content-visibility: auto`: diferir su render interfería
con el timeline del parallax.

---

## 5. Rendimiento

- **Cero dependencias, cero terceros.** Ninguna request sale del dominio.
- **Poppins auto-hospedada** (subset latin, `font-display: swap`), con preload
  de los pesos 400 y 800. Evita el round-trip a `fonts.googleapis.com` en el
  camino crítico.
- **LCP:** el fondo del hero es un `<img>` real con `fetchpriority="high"`,
  `srcset`/`sizes` y `<link rel="preload">`, no un `background-image` (que el
  navegador sólo descubre después de aplicar el CSS). Pesa **4,9 KB** en WebP.
- **WebP con fallback JPEG** en todas las fotos, vía `<picture>`.
- Todas las imágenes llevan `width`/`height` → **CLS ≈ 0**.
- `content-visibility: auto` en las secciones bajo el pliegue.
- El JS carga con `defer`, escucha el scroll con listeners `passive` y
  `requestAnimationFrame`, y usa `IntersectionObserver` en vez de medir en cada
  frame.

### Lighthouse

Corrido con `lighthouse` sobre las páginas construidas, en las dos variantes y
en los dos form factors:

| Página | Modo | Rendimiento | Accesibilidad | Buenas prácticas | SEO |
|---|---|---|---|---|---|
| WhatsApp | móvil | **100** | **100** | **100** | **100** |
| WhatsApp | escritorio | **100** | **100** | **100** | **100** |
| Online | móvil | **100** | **100** | **100** | **100** |
| Online | escritorio | **100** | **100** | **100** | **100** |

Métricas con la simulación móvil de Lighthouse (4G lenta, CPU ×4):

| | Móvil | Escritorio |
|---|---|---|
| FCP | 1,1 s | 0,3 s |
| LCP | 1,4 s | 0,3 s |
| TBT | **0 ms** | **0 ms** |
| CLS | 0,001 | 0,001 |
| Speed Index | 1,1 s | 0,3 s |

Para reproducirlo:

```bash
npx lighthouse http://localhost:4321/afiliacion-whatsapp/ --view
```

**Lo que queda en los diagnósticos** (ninguno afecta al puntaje, que sale sólo
de las métricas de arriba):

- *Caché ineficiente* — el servidor de desarrollo no manda `Cache-Control`. En
  producción lo resuelve el `.htaccess`.
- *CSS y JS sin minificar* — 5 KB entre los dos, ya comprimidos. Están sin
  minificar a propósito: el proyecto no tiene build y lo que se lee en el repo
  es exactamente lo que se sirve. Si querés esos 5 KB:
  `npx esbuild assets/css/medicals.css --minify --outfile=assets/css/medicals.css --allow-overwrite`.
- *CSS que bloquea el render* — 360 ms estimados en móvil. Se eliminarían
  inlineando el CSS crítico, a costa de duplicar estilos entre las dos páginas.
  Con LCP de 1,4 s no hace falta.

### Peso real

Medido en Chrome con caché deshabilitada, viewport 390×844:

| | |
|---|---|
| Requests | **11** |
| Transferencia sin comprimir | **147 KB** |
| Transferencia con gzip | **≈ 67 KB** (fuentes y WebP ya vienen comprimidos) |

Sobre servidor real la cifra baja algo más con brotli. La foto de la familia
(35 KB) no entra en la primera carga: está bajo el pliegue y va con
`loading="lazy"`.

---

## 6. Accesibilidad

- HTML semántico con landmarks (`header` / `nav` / `main` / `footer`) y cada
  sección etiquetada con `aria-labelledby`.
- Enlace «saltar al contenido», foco visible con `:focus-visible` en todo
  elemento interactivo, y objetivos táctiles de 44–48 px.
- FAQ y comparador construidos con `<details>` / `<summary>` nativos: funcionan
  con teclado, con lector de pantalla y **sin JavaScript**.
- El menú móvil gestiona `aria-expanded`, cierra con `Escape`, bloquea el scroll
  del fondo, cicla el foco dentro del panel y usa `inert` cuando está cerrado.
  Por encima de 768 px nada de eso aplica: el panel está a la vista, nunca lleva
  `inert` y el JS no lo trata como overlay.
- El `<nav>` es **uno solo** para móvil y escritorio; en escritorio pasa a
  `display: contents` para que logo, enlaces y CTA queden repartidos con
  `space-between` como en el prototipo. Verificado con el árbol de accesibilidad
  de Chrome: el landmark `navigation` («Navegación principal») sobrevive, con o
  sin JavaScript.
- La hamburguesa mide 38×32 px como en el prototipo, pero un pseudo-elemento le
  extiende el área de toque a 50×44 sin cambiar el dibujo.
- La tabla comparativa usa `<th scope>` y `<caption>`; el «Sí» / «No» de cada
  celda está en el DOM (el tilde y el guion son iconos CSS decorativos).
- Se respetan `prefers-reduced-motion` y `prefers-contrast`.
- Sin JavaScript la página se ve y se navega completa: el menú pasa a mostrarse
  en línea y las animaciones de entrada quedan desactivadas.

---

## 7. SEO

- `title`, `description`, `canonical` y `hreflang` únicos por variante.
  **Importante:** las dos páginas son casi idénticas en contenido. Si vas a
  publicar ambas a la vez, elegí una como canónica o dejá una en `noindex`
  para no competir contigo mismo.
- Open Graph + Twitter Card completos, con imagen 1200×630 propia.
- JSON-LD con `Organization`, `WebSite`, `WebPage`, `BreadcrumbList`,
  `Service` + `OfferCatalog` (los cuatro planes) y `FAQPage` (las 10 preguntas,
  candidatas a rich result).
- Jerarquía de encabezados correcta: un solo `h1`, `h2` por sección, `h3` en
  ítems.
- `robots.txt` + `sitemap.xml`.

En el `OfferCatalog` **no se declara precio** a propósito: el prototipo muestra
«Desde $...» y no existe una cifra real. Declarar un precio inventado sería
motivo de penalización por datos estructurados engañosos.

---

## 8. Browsing agéntico

Las landings están pensadas para que un agente pueda leerlas y **actuar** sobre
ellas:

- **Todo el contenido está en el HTML servido.** Nada se inyecta por JS, así que
  un agente que no ejecuta scripts ve la página completa.
- **Los CTA son `<a href>` reales** con el destino ya resuelto. El JavaScript
  sólo les *agrega* atribución; no los crea.
- Cada CTA lleva `data-agent-action="start-enrollment"` y, los de plan,
  `data-plan="MD250"`.
- El JSON-LD declara la acción principal como `potentialAction`
  (`CommunicateAction` en la variante WhatsApp, `RegisterAction` en la online),
  con su `EntryPoint`.
- **`/llms.txt`** resume en texto plano qué es Medical's, los cuatro planes, los
  pasos del proceso, qué acciones hay disponibles y qué **no** se debe citar
  (precios inexistentes, testimonios ilustrativos).
- `robots.txt` permite explícitamente a GPTBot, ClaudeBot, PerplexityBot,
  OAI-SearchBot, Google-Extended y compañía.

---

## 9. Captación de leads

El diseño no tiene formulario: el CTA *es* la conversión. Lo que se agregó
alrededor para que cada click sirva:

**Atribución.** `assets/js/medicals.js` captura `utm_*`, `gclid`, `fbclid`, `ttclid` y
`msclkid` de la URL, los guarda 30 días en `localStorage` y los propaga a todos
los CTA. En el flujo online viajan como query params; en el de WhatsApp viajan
**dentro del mensaje**, porque `wa.me` sólo acepta `?text=`:

```
Hola, quiero afiliarme al plan MD250 de Medical's.

Plan de interés: MD250
[ref: source=google · medium=cpc · campaign=prepaga-caba · gclid=EAIa...]
```

Eso llega tal cual al vendedor y al CRM, sin integración extra.

**Eventos.** Cada acción hace `dataLayer.push()` (GTM/GA4) y emite un
`CustomEvent`, para poder enganchar cualquier tag manager sin tocar el archivo:

| Evento | Cuándo |
|---|---|
| `page_view` | al cargar |
| `lead_intent` | click en cualquier CTA — incluye `cta_id` y `plan` |
| `compare_plans_open` | se abre el comparador |
| `faq_open` | se abre una pregunta — incluye cuál |
| `scroll_depth` | 25 / 50 / 75 / 100 % |

```js
document.addEventListener('medicals:lead_intent', e => console.log(e.detail));
```

**Intención por plan.** Los botones «Ver plan» no son decorativos: cada uno
arranca el flujo con su plan preseleccionado (`?plan=MD350` o mensaje de
WhatsApp específico), así se sabe qué cobertura miraba la persona.

**Siguiente paso sugerido.** Si querés capturar el lead *antes* de derivarlo,
el lugar natural es un mini-formulario de 3 campos (nombre, edad, integrantes
del grupo) delante del CTA del hero. No lo agregué porque no está en el Figma y
me pediste esa estética exacta — pero cambia mucho el volumen de leads y el
sistema de diseño ya tiene todo lo necesario para construirlo.

---

## 10. Verificado

Todo esto se corrió sobre las páginas ya construidas, no es una lista de
intenciones:

- **axe-core** (WCAG 2.0/2.1/2.2 A + AA + best-practice), en las dos variantes y
  el índice, a 390 px y 1440 px, con los `<details>` abiertos:
  **0 violaciones**.
- **html-validate** (preset *recommended*): limpio. El único aviso que queda es
  `doctype-style`, una preferencia del linter por `<!DOCTYPE>` en mayúsculas;
  `<!doctype html>` es igualmente válido.
- **Sin JavaScript**: el contenido se ve completo, la navegación pasa a estar en
  línea y los 10 CTA siguen siendo enlaces `wa.me` reales.
- **Menú**: abre, mueve el foco al primer ítem, bloquea el scroll y cierra con
  `Escape`.
- **Atribución**: verificada de punta a punta con
  `?utm_source=google&utm_medium=cpc&gclid=TEST123` en las dos variantes.
- **Sin errores de consola ni requests fallidas** en ninguna de las dos páginas.
- **Lighthouse**: 100/100/100/100 en las dos variantes, móvil y escritorio.
- **Parallax de scroll**: verificado en los tres caminos. Con scroll-driven
  animations las tres capas recorren su rango de forma continua y sin estilos
  inline (lo maneja el compositor); simulando un navegador sin soporte, el
  respaldo en JS produce los mismos valores con diferencias de 2–6 px; y con
  `prefers-reduced-motion: reduce` no hay ningún `transform` aplicado.
- **Flotado continuo**: muestreado durante 5,4 s **sin tocar el scroll**. Las
  dos cifras se desplazan por recorridos distintos (la filigrana llegó a
  −14 px en vertical y +6 px en horizontal; la cifra, a −11 px y −5 px) con
  rotaciones de menos de un grado, y nunca coinciden. Al sacar la sección de
  pantalla el `animation-play-state` pasa a `paused`.
- **Navbar**: medido contra el prototipo a 390 / 767 / 768 / 1440 px. Coinciden
  alto del header, caja del logo, posición de los tres bloques, tipografías,
  colores, paddings, el `gap` de 28 px, la caja de la hamburguesa y las
  transformadas de la «X». Diferencias residuales de 1–3 px por renderizado de
  fuente.
- Los 4 planes, las 10 preguntas frecuentes y las 10 filas del comparador
  coinciden con el prototipo palabra por palabra.

### Un bug que apareció durante la verificación

El `backdrop-filter: blur(12px)` del header lo convierte en bloque contenedor de
sus descendientes `position: fixed`. El panel del menú, con `inset: 68px 0 0 0`,
resolvía esos valores contra los 68 px del header y quedaba con altura cero: se
veía una franja blanca de 40 px y nada más. Está resuelto posicionando el panel
en `absolute` contra el header (`top: 100%; height: calc(100svh - 68px)`). Lo
dejo anotado porque es el tipo de cosa que reaparece si alguien vuelve a tocar
el header.
