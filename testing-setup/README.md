# Venta Autogestiva — TESTING

URL: https://wspflows.cober.online/afiliaciones-venta-autogestiva
Puertos: backend 127.0.0.1:4021 (container 4007), frontend 127.0.0.1:4022
DB: `cober360-venta-autogestiva-testing` (usuario `autogestiva-test`, pass en `../.db-testing-pass`)

## Aislamiento de prod
- Secretos JWT propios, BUSINESS_UNIT=autogestiva-testing.
- Twilio/WhatsApp, SMTP, VaFirma, Gecros, Meta, Sheets, Firebase, OpenAI, MercadoPago: vacíos/dummy.
- `DISABLE_JOBS=1`: no arrancan reasignación, sync VaFirma ni sweep de Cober Flow.
- Código de verificación (OTP) SIN envío: `OTP_TESTING_BYPASS=1` en `backend/.env` (sólo actúa si
  `BUSINESS_UNIT` contiene "testing"). El backend no manda WhatsApp/email y devuelve `codigo_testing`;
  `/autogestion/verificar` lo completa solo. Para volver al envío real: borrar la variable y reiniciar
  el backend (tocar un .js). Los topes de prod siguen: 10 códigos por teléfono por día.
- reCAPTCHA desactivado: front con `NEXT_PUBLIC_RECAPTCHA_DISABLED=1` (lib/recaptcha.tsx, no carga Google)
  + backend con `RECAPTCHA_BYPASS=1` (acepta cualquier token).
- Sin GTM: `NEXT_PUBLIC_GTM_ID=` en frontend/.env.local + build-arg `STRIP_GTM=1`.
- DB anonimizada (emails/teléfonos/DNI de clientes y prospectos; sesiones Cober Flow/OTP/recontacto vaciadas).
  `users` conserva emails (para loguearse con las mismas credenciales de staff). JSON de pólizas no se scrubbea.
- CORS: `CORS_EXTRA_ORIGINS=https://wspflows.cober.online` (BASE_URL trae path y no matchea el Origin).
- `backend/uploads` arranca vacío (no se copiaron documentos de prod).

## Setup (root, una vez)
    bash testing-setup/1-crear-db.sh   # SIN sudo, pide la pass de root de MySQL
    sudo cp testing-setup/nginx-venta-autogestiva-testing.conf /etc/nginx/snippets/venta-autogestiva-testing.conf
    # include dentro del server 443 de sites-available/wspflows.cober.online
    sudo ufw allow from 172.28.0.0/16 to any port 3306 proto tcp comment venta-autogestiva-testing
    sudo nginx -t && sudo systemctl reload nginx

## Operación
    docker compose up -d                      # backend con hot-reload (override), frontend prod build
    sudo bash testing-setup/3-rebuild-front.sh   # tras tocar el front (sólo testing, verifica al final)
    bash testing-setup/2-anonimizar.sh   # tras re-copiar datos de prod

## Refrescar datos desde prod
    mysql -u root -p -e "DROP DATABASE \`cober360-venta-autogestiva-testing\`"
    bash testing-setup/1-crear-db.sh   # SIN sudo, pide la pass de root de MySQL

## Mapa de calor (pestaña del admin + Microsoft Clarity)
Pestaña **Analítica → Mapa de calor** en `/admin/mapa-caliente` (la ruta conserva el nombre viejo), sólo para el usuario master
(`master@cober360.com`). Muestra: embudo paso a paso con % de caída, tabla de calor por pantalla
(tiempo, abandono, bloqueos del «Siguiente», campos lentos, errores, salidas de pestaña + rage/dead
clicks, quickbacks y scroll de Clarity), campos que frenan, último campo antes de irse y errores.
Los mapas de calor visuales y las grabaciones quedan en clarity.microsoft.com (botón en la pestaña):
Clarity no permite exportarlos.

Cómo se cuenta: **entrada** = cada vez que se abre una pantalla (recargas y volver atrás incluidos);
**sesión** = visita continua, compartida entre pestañas, se corta tras 30 min sin actividad
(localStorage `ag_funnel_ses`); **persona** = mismo navegador (localStorage `ag_funnel_vid`). Cada evento
guarda la hora real del navegador (no la de llegada). La sección «Recorridos» muestra cada sesión de punta
a punta.

Qué se registra (eventos de `funnel_eventos`): `vista`, `tiempo_pantalla` (activo, por tramos),
`click` (botón/enlace/opción/casilla/desplegable/CTA, con su texto), `click_sin_accion`, `campo` (al salir
de cada campo: ms con el foco + completado/corregido/vacio/con_error/sin_cambios/archivo_cargado; nunca el
valor), `espera_api` (ms de cada respuesta del servidor + status), `campo_faltante`, errores e hitos del
funnel. Reglas de privacidad de clicks/campos: `frontend/lib/analytics-dom.ts` (zonas `data-clarity-mask`
→ «área protegida»; opciones → sólo el nombre del grupo). La pestaña tiene «Detalle por pantalla» (cada
click, cada campo, tiempos, esperas) y «Recorridos» → «Paso a paso» (todo lo que hizo una sesión, en orden).

Datos:
- **Propios** (tabla `funnel_eventos`, se crea sola): el navegador manda eventos anónimos a
  `POST /api/public/funnel-eventos` (`frontend/lib/analytics.ts`, `components/autogestion/field-tracker.tsx`
  y `app/analytics/funnel.js` para las landings). Se activa con `NEXT_PUBLIC_FUNNEL_EVENTOS=1`.
- **Clarity** (tabla `clarity_export_cache`): `backend/services/clarityExportService.js` consulta la
  Data Export API (máx. 10/día; se refresca cada 6 h). Requiere `CLARITY_API_TOKEN`.

Configuración:
- Front (`frontend/.env.local`, requiere rebuild): `NEXT_PUBLIC_CLARITY_PROJECT_ID=yx73acfk27`,
  `NEXT_PUBLIC_ANALYTICS_MASTER_EMAILS`, `NEXT_PUBLIC_FUNNEL_EVENTOS=1`.
- Back (`backend/.env`, ignorado por git; docker-compose.yml no es editable por el grupo):
  `MASTER_EMAILS` (protege la API) y `CLARITY_API_TOKEN` (Clarity → Settings → Data Export →
  Generate new API token). El backend corre con nodemon: toma los cambios al reiniciarse
  (basta tocar un .js, p. ej. `touch backend/routes/admin/mapaCalienteRoutes.js`).
- Clarity: Settings → Masking → **Balanced**; Settings → Team: sólo el master.

Privacidad: nunca se mandan valores cargados. Inputs siempre enmascarados en Clarity, más
`data-clarity-mask` en DDJJ, nombres, DNI, fotos, revisión y `/estado`. En salud, ids y labels de
campos se reducen a genéricos (`campoSeguro` en `lib/analytics.ts`) para no delatar respuestas.

Filtros útiles en Clarity: etiquetas `campo_faltante`, `campo_lento`, `abandono_campo`, `pestana_oculta`,
`motivo`, `paso`; heatmaps por `/autogestion/poliza?paso=…`.

## Mapa visual (capturas con manchas de calor)
Pestaña **Analítica → Mapa visual** (`/admin/mapa-visual`, `/backoffice/mapa-visual`), sólo master. Muestra
la captura de cada paso (landing, inicio, código, cotizador y los 4 pasos de la solicitud), en celular y en
computadora, con tres capas: **clics y toques** (manchas verde → rojo), **tiempo en campos** y **problemas**
(recuadros rojos/amarillos: se fueron acá, quisieron seguir sin completarlo, quedó con error, tardan mucho;
✕ = toque en algo que no hace nada). Mismas reglas de gravedad que el «Mapa de calor» (`components/analitica/comun.tsx`).

- **Posición de cada clic**: el tracker manda `px`/`py` (milésimos dentro del elemento tocado) y `w` (ancho
  de la pantalla) → columnas `pos_x`, `pos_y`, `ancho_vista` de `funnel_eventos` (se agregan solas). Los clics
  sin acción se anclan al bloque más cercano con `data-mapa="…"` o `id` (`campo = ancla:…`). En las zonas
  protegidas (salud) no se guarda la posición. Los clics de antes se dibujan en el centro de su elemento.
- **Capturas**: `backend/uploads/mapa-visual/<pantalla>-<celular|computadora>.png` + `.json` (caja de cada
  elemento con la misma clave que el tracker, de `window.__mapaClaves`). El backend las sirve sólo al master
  (`GET /api/admin/mapa-caliente/visual/captura`). Se regeneran cuando cambia el diseño:
  ```bash
  cd /var/www/cober360-venta-autogestiva-testing/testing-setup/capturas
  npm install            # la primera vez (puppeteer-core, mysql2)
  node capturar.js       # recorre el front de testing (127.0.0.1:4022) con el teléfono 1155550197
  ```
  El front tiene que tener el tracker nuevo (rebuild). El script corta los eventos del mapa de calor y
  Clarity, no guarda el borrador de la solicitud (Integrantes, Salud y Resumen se abren con uno de ejemplo
  que sólo existe en el navegador) y al final borra el cliente/prospecto de prueba (`limpiar.js`).
  Variables: `CAPTURAS_BASE`, `CAPTURAS_DIR`, `CAPTURAS_TELEFONO`, `CHROME`.

## Requerimientos «autogestiva | Nexo» (2026-10-14)
- **Alta sin DNI ni email**: `/autogestion/iniciar` pide nombre, apellido, teléfono y localidad. La cuenta
  (`clientes`) se identifica por la línea de teléfono validada con el código; DNI y email se piden en el paso
  «Datos» de la solicitud y el DNI se guarda al generarla (si ya es de otra cuenta → 409 `DNI_EN_OTRA_CUENTA`).
  «Ver mi solicitud» pide sólo el teléfono. Un teléfono compartido = una sola cuenta.
- **Estados y comentarios**: funcionan con prospectos sin vendedor asignado (todos los de autogestión);
  el estado vive en `prospectos.estado` y el comentario queda en `historial_acciones`.
- **Borrar prospecto** (admin → «Más acciones»): borrado completo (también documentos y audios/archivos
  de WhatsApp en `backend/uploads`) + libera el teléfono. Requiere
  `PERMITIR_BORRAR_PROSPECTOS=1` en `backend/.env` (en producción NO definirla).
- **Plantillas por paso abandonado** (recontacto): SIDs de Twilio en `backend/.env`:
  `TWILIO_RECONTACTO_TEMPLATE_DATOS`, `_COTIZACION`, `_DDJJ`, `_PAGO`. Sin SID se manda como texto libre.
- **Audios de WhatsApp**: el webhook de recontacto descarga el adjunto (columnas `archivo_url/archivo_tipo`).
- Migraciones aplicadas en la DB de testing (`backend/migrations/20261014_*.sql`): ENUM ampliado de
  `prospectos.estado`, adjuntos en `recontacto_mensajes`, `clientes.dni` opcional.

## Archivos no trackeados (copiados de prod a mano)
docker-compose.yml (reescrito), docker-compose.override.yml, .dockerignore, frontend/.env.local (reescrito),
frontend/Dockerfile (+STRIP_GTM), frontend/pnpm-lock.yaml, backend/config/db.js, backend/package-lock.json
