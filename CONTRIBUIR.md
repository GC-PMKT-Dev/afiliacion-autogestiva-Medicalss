# Cómo trabajar en Afiliación Autogestiva Medical's

Trabajás en tu máquina, con datos de prueba. Tus cambios llegan a producción así:

**tu rama → Pull Request → revisión → `main` → deploy del responsable.**

Nada de lo que hagas en tu máquina o en tu rama toca producción.

## Las 5 reglas

1. **No se edita nada en el servidor.** Todo cambio pasa por GitHub.
2. **No se suben secretos ni datos reales.** El `.env` nunca se commitea, y nunca uses un dump de la base de producción.
3. **No se sube directo a `main`.** Siempre una rama y un Pull Request.
4. **La base se cambia solo con migraciones** (carpeta `backend/migrations/`).
5. **Un PR, un tema chico.**

## Una sola vez: preparar tu máquina

1. Instalá **GitHub Desktop**, **Docker Desktop** (en Windows, con WSL 2) y **VS Code**.
2. Entrá a GitHub Desktop con tu cuenta. Tenés que haber aceptado la invitación a la organización **GC-PMKT-Dev**.
3. **File → Clone repository…** → pestaña *GitHub.com* → `GC-PMKT-Dev/afiliacion-autogestiva-Medicalss`. En Windows elegí una carpeta corta, como `C:\dev\`.
4. **Repository → Open in Visual Studio Code**, y en la terminal de VS Code:

   ```bash
   cp backend/.env.example backend/.env
   cp backend/config/db.js.example backend/config/db.js
   cp frontend/.env.local.example frontend/.env.local
   ```

   Completá en `backend/.env` los secretos propios de tu máquina (`JWT_SECRET`, etc. — generalos con
   `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`). Las integraciones externas
   (Twilio, OpenAI, Gecros, VaFirma, MercadoPago, Google) son **opcionales en local**: dejalas vacías y esas
   funciones quedan deshabilitadas, no rompen el arranque.

5. Levantá todo con Docker:

   ```bash
   docker compose -f docker-compose.local.yml up -d --build
   docker compose -f docker-compose.local.yml logs -f backend
   ```

   La primera vez tarda unos minutos: se construyen las imágenes, se crea la base `venta_autogestiva_local`
   y se cargan el esquema (`backend/db-init/01-schema.sql`), los catálogos de referencia (provincias,
   localidades, planes — `02-catalogos.sql`) y dos usuarios de prueba (`03-usuarios-prueba.sql`).

6. Abrí **http://localhost:3000/login** y entrá con:
   - **admin@local.test** / **Prueba123!** (rol admin)
   - **backoffice@local.test** / **Prueba123!** (rol back office)

Si algo de esto no anda, avisá: es un error de esta guía y lo corregimos para el próximo.

Comandos útiles:

| Para | Comando |
|---|---|
| Ver los logs | `docker compose -f docker-compose.local.yml logs -f backend` (o `frontend`, `db`) |
| Apagar | `docker compose -f docker-compose.local.yml down` |
| Empezar con la base vacía de nuevo | `docker compose -f docker-compose.local.yml down -v && docker compose -f docker-compose.local.yml up -d` |
| Entrar a la base | `docker compose -f docker-compose.local.yml exec db mysql -uroot -pdesarrollo venta_autogestiva_local` |
| Lint del frontend | `docker compose -f docker-compose.local.yml exec frontend npm run lint` |
| Tests | No hay tests reales todavía (`backend/package.json` tiene un placeholder) |

## Cada tarea, paso a paso

### 1. Partí de `main` actualizado
En GitHub Desktop, **Current branch → main → Fetch origin → Pull origin**.

### 2. Creá tu rama
**Current branch → New branch**, con un nombre que diga qué hace:
- `feature/filtro-por-plan` para algo nuevo
- `fix/login-sin-captcha` para arreglar un error
- `docs/guia-local` para documentación

Base: **main**.

### 3. Trabajá y probá en tu máquina
Si cambiás la base de datos, agregá un archivo nuevo en `backend/migrations/` (seguí el formato de fecha de
los que ya hay) y commiteálo junto con el cambio de código. Nunca cambies la base a mano.

### 4. Hacé commit
Antes de commitear en GitHub Desktop, revisá la lista de archivos cambiados:
- Que **no** aparezca ningún `.env`, `.bak`, planilla, dump ni archivo con datos.
- Que no haya archivos que no tocaste a propósito.

Escribí un **Summary** corto y concreto ("Agrega filtro por plan en el directorio") y confirmá el commit.
Mejor varios commits chicos que uno gigante.

### 5. Subí la rama
**Publish branch** (o **Push origin** si ya la habías publicado antes).

### 6. Abrí el Pull Request
**Create Pull Request** abre GitHub en el navegador. Contá qué cambia, cómo se prueba, y si agrega una
migración o una variable de entorno nueva. Pedile la revisión a **Santiago Solano**, que revisa y mergea
todos los PR de este repo.

### 7. Correcciones de la revisión
Hacelas en la misma rama: commit y push. El PR se actualiza solo, no abras uno nuevo.

### 8. Merge
Lo hace quien revisa. Después, volvé a `main` en GitHub Desktop y hacé **Fetch origin** + **Pull origin**.
Podés borrar tu rama.

### 9. Pasaje a producción
Lo hace el responsable del deploy, a partir de lo que está en `main`. Si tu cambio necesita algo especial
(una variable nueva en el `.env` real, una migración pesada), escribilo en el PR.

## Cuando `main` avanzó mientras trabajabas

**Branch → Update from main** en GitHub Desktop. Si hay conflictos, abrilos en VS Code, elegí con qué te
quedás en cada bloque, guardá y confirmá el merge. Si dudás, preguntá antes de resolverlo.

## Qué no hacer

- Commitear directo en `main`.
- Subir el `.env`, un `.bak`, o pegar una clave real en el código. Si pasa, avisá enseguida: hay que rotar
  esa credencial aunque después se borre el commit.
- Pedir el `.env` de producción o una copia de la base real para probar.
- Hacer PR enormes que mezclan varias cosas.

## Dónde está cada cosa

| Carpeta/servidor | Qué corre ahí | Repo / rama |
|---|---|---|
| `/var/www/cober360-venta-autogestiva` | **Producción real** | `GC-PMKT-Dev/Cober360-VentaAutogestiva-`, hoy en una rama local sin publicar — en regularización |
| `/var/www/cober360-venta-autogestiva-testing` | Ambiente de prueba en el servidor | mismo repo de arriba, rama `santi-dev` |
| Este repo (`afiliacion-autogestiva-Medicalss`) | Copia para que los programadores clonen y trabajen en su máquina | `main` / `trabajo-local` |

## Pendiente conocido (no es responsabilidad de quien clona)

- `backend/db-init/01-schema.sql` es una foto del esquema de testing del 2026-12-15: si alguien agrega una
  migración nueva en `backend/migrations/`, hay que aplicarla también a mano en la base local (no hay un
  `db:migrate` que lo automatice todavía).
- No hay CI (`.github/workflows`) ni plantilla de Pull Request: fase 3, sin empezar.
- No hay tests automáticos (`backend/package.json` tiene un placeholder).
- Producción (`/var/www/cober360-venta-autogestiva`) corre una rama que no está en GitHub, con cambios sin
  commitear: hay que sincronizarla antes de que el deploy desde `main` sea seguro.
