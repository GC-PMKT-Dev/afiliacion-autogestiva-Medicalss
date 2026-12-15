# Cober Flow — venta autogestiva por WhatsApp

Port del bot original (`bot-wss-baileys`) a esta unidad de negocio. Módulo
**aislado**: no modifica el flujo de prospectos/vendedores existente.

## Flujo

```
Landing → POST /api/coberflow/iniciar { telefono, nombre? }  (business-initiated)
   ó  el cliente manda CUALQUIER mensaje al WhatsApp de Medical's (no hace falta
      una frase exacta; "QUIERO MEDICALS" y variantes sólo sirven para reiniciar
      el flujo a mitad de camino). Los mensajes ajenos al canal (ver
      palabrasProhibidas.js) no arrancan nada.
  → template apertura (solo_mi | familia)
  → WhatsApp Flow (titular | grupo familiar): nombre, edad, email, dni, zona, tipo afiliación (+ integrantes)
  → valida zona (CABA / AMBA) — fuera → cierre
  → medio de pago (crédito 45% · débito/transferencia/efectivo 20%)
  → agradecimiento + link al catálogo + espera 2-3 min (planes_ofrecer_at + job de sweep)
  → lista de planes SIN precio (MD150/MD250/MD350/MD450)
  → elige plan →  se crea el prospecto (origen "Autogestión WhatsApp", SIN asignar)
                  + familiares + grupo + FormLead.cotizarLead() (persiste cotizaciones)
  → card PNG (Puppeteer) + template bifurcación
  → "Seguir por WhatsApp": crea/linkea `clientes` al prospecto y manda un
       ACCESO DIRECTO: {BASE_URL}/autogestion/acceso?t=<token firmado 24h>
       El link canjea la sesión de cliente SIN OTP (POST /clientes/acceso),
       marca la cuenta verificada y cae directo en /autogestion/poliza precargada
       (declaración de salud + DNI + generar solicitud). Re-usable 24h.
       Si no se pudo linkear (cuenta verificada de otro teléfono, etc.) →
       fallback a {BASE_URL}/autogestion/iniciar?next=... (con OTP).
  → "Hablar con asesor": cierre (el lead ya quedó cargado)
```

## Archivos

| Archivo | Rol |
|---|---|
| `index.js` | Máquina de estados + `isTrigger` / `hasSession` / `handle` / `runSweep` |
| `sessionStore.js` | Persistencia en `cober_flow_sesiones` (reemplaza el Map en RAM) |
| `flowPayload.js` | Parseo del payload del WhatsApp Flow (doble-encoded + anidado) |
| `safeSender.js` | Opt-out + dedupe 30s sobre `whatsappService` |
| `cotizacion.js` | Prospecto + familiares + `FormLead.cotizarLead` + descuento medio de pago |
| `handoff.js` | Linkeo `clientes` ↔ prospecto + link de acceso directo (`utils/accesoDirectoToken`) o fallback OTP |
| `planCard.js` | Card de cotización PNG (Puppeteer) |
| `palabrasProhibidas.js` | Diccionario de temas ajenos al canal (préstamos, jueguitos, recargas, apuestas…) + `detectar()` |
| `states.js` | Constantes de estado, planes y sus IDs |

## Integración

- `controllers/whatsappWebhookController.js` — todo lo que entra por el número de
  Medical's (`TWILIO_OTP_WHATSAPP_NUMBER`) va a `coberFlow.handle` antes del filtro
  "sólo prospectos". `handle` arranca el flujo con cualquier mensaje entrante que
  no sea un tema ajeno (palabrasProhibidas.js).
- `palabrasProhibidas.js` — `handle()` lo consulta en cada mensaje entrante. Sin
  sesión: el mensaje fuera de tema se ignora (queda en el log). Con sesión activa:
  se responde una vez con un mensaje de cierre (`mensajeFueraDeTema()`, con
  variantes para `queja` y `numero_equivocado`) y se **corta el flujo**
  (`sessionStore.reset`). Ampliable con `COBER_FLOW_BLOCKLIST_EXTRA` (sin deploy).
  Test: `node services/coberFlow/palabrasProhibidas.js "quiero robux"`.
- `routes/coberFlow/coberFlowRoutes.js` + `controllers/coberFlow/coberFlowController.js`
  — `POST /api/coberflow/iniciar` (público, reCAPTCHA + rate limit): lo llama la
  landing para disparar el template de apertura. Agregar el dominio de la landing
  a `CORS_EXTRA_ORIGINS`.
- `server.js` — monta `/coberflow` y arranca `jobs/coberFlowSweepJob.js` (cron cada 30s).
- `utils/accesoDirectoToken.js` + `POST /clientes/acceso` (`clientesController.accesoDirecto`,
  público + `clienteIniciarLimiter`) — canje del acceso directo. Front: `app/autogestion/acceso/page.tsx`.
- Frontend: `app/autogestion/iniciar` + `verificar` respetan `?next=` (fallback OTP).
- Migración: `migrations/20260828_create_cober_flow_sesiones.sql`.
- Variables: ver `backend/.env.coberflow.example`.

## Número de WhatsApp

El flujo **envía y recibe por el mismo número que el OTP de la landing**
(`TWILIO_OTP_*`, WABA "Medical's") — **no** el número productivo del CRM. Ver
`services/coberFlow/sender.js`. En la consola de Twilio de esa cuenta hay que:

1. Apuntar el webhook de mensajes entrantes a `{BASE_URL}/api/webhooks/whatsapp`.
2. Aprobar los 6 templates del flujo en esa WABA.

## Estado de los templates (cuenta OTP AC6dc9...)

| Env | ContentSid | Estado |
|---|---|---|
| `COBER_FLOW_TPL_APERTURA` | `HXd8d01ffff7da032ac26c370b1a7ae736` | quick-reply MARKETING, `{{1}}`=nombre — **approved** |
| `COBER_FLOW_TPL_MEDIO_PAGO` | `HX9946757633905f72bdf36783017321c9` | list-picker v3: 4 opciones (débito TC 45%, débito cuenta 35%, efectivo, transferencia — estos 2 sin %; el 20% se avisa al elegirlos). Se envía in-session, sin aprobación. v1/v2 sin usar |
| `COBER_FLOW_TPL_BIFURCACION` | `HX9aa87557012c77be0fc9d0b4709aeeea` | quick-reply UTILITY, `{{1}}`=plan `{{2}}`=precio — **approved** |
| `COBER_FLOW_TPL_PLANES_LISTA` | `HXb782a83046fc416cb56312fd314562e6` | list-picker — se envía in-session (no requiere aprobación) |
| `COBER_FLOW_FLOW_TITULAR` | `HX9189b4a4c9ea224bfe92832a4ccbd9cd` | twilio/flows "flow_individual" — **approved** |
| `COBER_FLOW_FLOW_GRUPO` | `HX305c32b41499b4bd62ed88a7cd14ed21` | twilio/flows "flow_familiar" — **approved** |

## Pendiente / limitaciones conocidas

- **Claves del payload de los Flows**: los SINGLE_SELECT de `flow_individual` /
  `flow_familiar` no tienen `name` explícito. `handleFlowCompletion` loguea el
  payload crudo (`[CoberFlow] Flow payload`); confirmar con una prueba real que
  `zona`, `tipo_afiliacion`, `vinculo_persona_*`, `cantidad_total` y
  `categoria_monotributo` se están extrayendo, y ajustar los alias de
  `extractField` si hace falta.
- El Flow de grupo lista categorías de monotributo sólo A–I + "OTRA" (faltan
  J/K y exentos) y muestra sueldo/categoría a todos; el backend ignora los
  campos que no correspondan al `tipo_afiliacion` elegido.
- El descuento por medio de pago se muestra en la card / bifurcación pero **no**
  se persiste en `cotizaciones.total_final` (queda valor de lista − aportes, que
  es lo que consume el formulario de póliza). El asesor/backoffice lo aplica al
  generar la póliza; queda registrado en `prospectos.comentario`.
- Leads con zona fuera de CABA/AMBA: hoy sólo se responde el cierre, no se
  persiste el prospecto.
- Sin lock por teléfono: dos mensajes casi simultáneos del mismo número podrían
  pisarse (Twilio rara vez los manda así de rápido).
