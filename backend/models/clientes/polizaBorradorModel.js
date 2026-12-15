const fs = require('fs');
const db = require('../../config/db');

// Borrador server-side del formulario de póliza de autogestión (uno por
// cliente). Ver migrations/20260914_create_polizas_borrador.sql.

function borrarArchivo(ruta) {
  if (!ruta) return;
  fs.promises.unlink(ruta).catch((err) => {
    if (err.code !== 'ENOENT') console.error('⚠️ No se pudo borrar archivo de borrador:', ruta, err.message);
  });
}

function parseDatos(raw) {
  try {
    return typeof raw === 'string' ? JSON.parse(raw) : raw || {};
  } catch {
    return {};
  }
}

const PolizaBorradorModel = {
  async obtenerPorCliente(clienteId) {
    const [rows] = await db.query('SELECT * FROM polizas_borrador WHERE cliente_id = ? LIMIT 1', [clienteId]);
    if (rows.length === 0) return null;
    return { ...rows[0], datos: parseDatos(rows[0].datos) };
  },

  async listarDocumentos(borradorId) {
    const [rows] = await db.query(
      'SELECT id, slot, nombre_original, nombre_archivo, ruta_archivo, tipo_mime, tamano_bytes, created_at FROM polizas_borrador_documentos WHERE borrador_id = ? ORDER BY id',
      [borradorId]
    );
    return rows;
  },

  /**
   * Crea o actualiza el borrador del cliente. `datos` es el objeto del form;
   * `progresoDetalle` el avance por sección y `paso` el paso actual (backoffice).
   */
  async guardar(clienteId, { cotizacionId, datos, progreso, progresoDetalle = null, paso = null }) {
    await db.query(
      `INSERT INTO polizas_borrador (cliente_id, cotizacion_id, datos, progreso, progreso_detalle, paso)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE cotizacion_id = VALUES(cotizacion_id), datos = VALUES(datos), progreso = VALUES(progreso),
         progreso_detalle = VALUES(progreso_detalle), paso = VALUES(paso)`,
      [
        clienteId,
        cotizacionId,
        JSON.stringify(datos ?? {}),
        progreso,
        progresoDetalle ? JSON.stringify(progresoDetalle) : null,
        paso,
      ]
    );
    return this.obtenerPorCliente(clienteId);
  },

  /** Devuelve el id del borrador del cliente, creándolo vacío si no existe. */
  async asegurar(clienteId, cotizacionId) {
    await db.query(
      `INSERT INTO polizas_borrador (cliente_id, cotizacion_id, datos, progreso) VALUES (?, ?, '{}', 0)
       ON DUPLICATE KEY UPDATE id = id`,
      [clienteId, cotizacionId ?? null]
    );
    const [rows] = await db.query('SELECT id FROM polizas_borrador WHERE cliente_id = ? LIMIT 1', [clienteId]);
    return rows[0].id;
  },

  /**
   * Guarda el archivo del slot, reemplazando (y borrando del disco) el que
   * hubiera antes en ese mismo slot.
   */
  async guardarDocumento(borradorId, slot, file) {
    const [previos] = await db.query(
      'SELECT id, ruta_archivo FROM polizas_borrador_documentos WHERE borrador_id = ? AND slot = ? LIMIT 1',
      [borradorId, slot]
    );
    await db.query(
      `INSERT INTO polizas_borrador_documentos (borrador_id, slot, nombre_original, nombre_archivo, ruta_archivo, tipo_mime, tamano_bytes)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE nombre_original = VALUES(nombre_original), nombre_archivo = VALUES(nombre_archivo),
         ruta_archivo = VALUES(ruta_archivo), tipo_mime = VALUES(tipo_mime), tamano_bytes = VALUES(tamano_bytes),
         created_at = CURRENT_TIMESTAMP`,
      [borradorId, slot, file.originalname, file.filename, file.path, file.mimetype, file.size]
    );
    if (previos.length > 0 && previos[0].ruta_archivo !== file.path) borrarArchivo(previos[0].ruta_archivo);
    const [rows] = await db.query(
      'SELECT id, slot, nombre_original, tipo_mime, tamano_bytes, created_at FROM polizas_borrador_documentos WHERE borrador_id = ? AND slot = ? LIMIT 1',
      [borradorId, slot]
    );
    return rows[0];
  },

  /** Documento del borrador del cliente (control de pertenencia incluido). */
  async obtenerDocumentoDeCliente(clienteId, documentoId) {
    const [rows] = await db.query(
      `SELECT d.* FROM polizas_borrador_documentos d
       JOIN polizas_borrador b ON b.id = d.borrador_id
       WHERE d.id = ? AND b.cliente_id = ? LIMIT 1`,
      [documentoId, clienteId]
    );
    return rows[0] || null;
  },

  async eliminarDocumentoDeCliente(clienteId, documentoId) {
    const doc = await this.obtenerDocumentoDeCliente(clienteId, documentoId);
    if (!doc) return false;
    await db.query('DELETE FROM polizas_borrador_documentos WHERE id = ?', [doc.id]);
    borrarArchivo(doc.ruta_archivo);
    return true;
  },

  /**
   * Borra el borrador del cliente y sus archivos del disco. Los que ya se
   * movieron a una póliza no están más en su ruta: el unlink los ignora (ENOENT).
   */
  async eliminarPorCliente(clienteId) {
    const borrador = await this.obtenerPorCliente(clienteId);
    if (!borrador) return;
    const docs = await this.listarDocumentos(borrador.id);
    await db.query('DELETE FROM polizas_borrador WHERE id = ?', [borrador.id]); // documentos: ON DELETE CASCADE
    docs.forEach((d) => borrarArchivo(d.ruta_archivo));
  },
};

module.exports = PolizaBorradorModel;
