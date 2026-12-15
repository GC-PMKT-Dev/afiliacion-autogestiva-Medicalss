// Borra de la base de TESTING el cliente / prospecto que crea capturar.js (por
// teléfono), con el mismo borrado completo que usa el backoffice. Lo llama
// capturar.js al terminar; también se puede correr solo: node limpiar.js 1155550197
// La conexión sale de docker-compose.yml (servicio backend) salvo que ya venga en
// el entorno; la base se conecta por 127.0.0.1.

const fs = require('fs')
const path = require('path')

const RAIZ = path.join(__dirname, '../..')
const telefono = String(process.argv[2] || '').replace(/\D/g, '').slice(-10)
if (telefono.length !== 10) {
  console.error('Uso: node limpiar.js <teléfono de 10 dígitos>')
  process.exit(1)
}

const compose = fs.readFileSync(path.join(RAIZ, 'docker-compose.yml'), 'utf8')
const deCompose = (clave) => (compose.match(new RegExp(`^\\s*${clave}:\\s*["']?([^"'\\n]+?)["']?\\s*$`, 'm')) || [])[1]
for (const clave of ['DB_USER', 'DB_PASSWORD', 'DB_NAME']) process.env[clave] = process.env[clave] || deCompose(clave)
process.env.DB_HOST = process.env.CAPTURAS_DB_HOST || '127.0.0.1'
if (!process.env.DB_NAME || !/testing/.test(process.env.DB_NAME)) {
  console.error(`Base «${process.env.DB_NAME}»: sólo se limpia la base de testing.`)
  process.exit(1)
}

// El backend no tiene node_modules en el host: mysql2 / dotenv salen de los de esta carpeta.
process.env.NODE_PATH = [path.join(__dirname, 'node_modules'), process.env.NODE_PATH].filter(Boolean).join(path.delimiter)
require('module').Module._initPaths()

const pool = require(path.join(RAIZ, 'backend/config/db'))
const { eliminarProspectoCompleto } = require(path.join(RAIZ, 'backend/models/admin/eliminarProspectoModel'))

;(async () => {
  const ultimos10 = "RIGHT(REGEXP_REPLACE(%s, '[^0-9]', ''), 10) = ?"
  const [prospectos] = await pool.query(`SELECT id FROM prospectos WHERE ${ultimos10.replace('%s', 'numero_contacto')}`, [telefono])
  let borrados = 0
  const archivos = []
  for (const { id } of prospectos) {
    // La base guarda la ruta como la ve el contenedor (/app/backend/uploads/…): el borrado
    // del modelo no la encuentra desde el host, así que los archivos se borran acá.
    const [docs] = await pool.query('SELECT ruta_archivo FROM poliza_documentos WHERE poliza_id IN (SELECT id FROM polizas WHERE prospecto_id = ?)', [id])
    const [borr] = await pool.query(
      'SELECT ruta_archivo FROM polizas_borrador_documentos WHERE borrador_id IN (SELECT id FROM polizas_borrador WHERE cliente_id IN (SELECT id FROM clientes WHERE prospecto_id = ?))',
      [id],
    )
    archivos.push(...[...docs, ...borr].map((r) => r.ruta_archivo).filter(Boolean))
    if (await eliminarProspectoCompleto(id)) borrados++
  }
  const UPLOADS = path.join(RAIZ, 'backend/uploads')
  const sinBorrar = []
  for (const ruta of archivos) {
    const local = path.resolve(String(ruta).replace(/^\/app\/backend\//, `${path.join(RAIZ, 'backend')}/`))
    if (!local.startsWith(UPLOADS + path.sep)) continue
    try {
      fs.unlinkSync(local)
    } catch (err) {
      if (err.code !== 'ENOENT') sinBorrar.push(local)
    }
  }
  // Cliente que llegó a verificar pero sin prospecto todavía.
  const [clientes] = await pool.query(`SELECT id FROM clientes WHERE prospecto_id IS NULL AND ${ultimos10.replace('%s', 'telefono')}`, [telefono])
  for (const { id } of clientes) {
    await pool.query('DELETE FROM polizas_borrador WHERE cliente_id = ?', [id]).catch(() => {})
    await pool.query('DELETE FROM clientes WHERE id = ?', [id])
  }
  console.log(`Cliente de prueba ${telefono}: ${borrados} prospecto(s) y ${clientes.length} cliente(s) sueltos borrados, ${archivos.length - sinBorrar.length} archivo(s).`)
  if (sinBorrar.length) console.log(`Sin permiso para borrar (hacerlo con sudo):\n  ${sinBorrar.join('\n  ')}`)
  await pool.end()
})().catch(async (err) => {
  console.error(err.message)
  await pool.end().catch(() => {})
  process.exit(1)
})
