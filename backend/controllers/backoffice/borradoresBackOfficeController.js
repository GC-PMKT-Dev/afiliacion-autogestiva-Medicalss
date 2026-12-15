const fs = require('fs');
const BorradoresModel = require('../../models/backoffice/borradoresBackOfficeModel');
const PolizaBorradorModel = require('../../models/clientes/polizaBorradorModel');

// Backoffice → Solicitudes en curso (borradores de autogestión). Rutas en
// routes/backoffice/borradoresRoutes.js, bajo la autenticación de backoffice.

const idValido = (v) => {
  const n = Number.parseInt(v, 10);
  return Number.isInteger(n) && n > 0 ? n : null;
};

const BorradoresBackOfficeController = {
  async listar(req, res) {
    try {
      const resultado = await BorradoresModel.listar(req.query);
      return res.json({ success: true, ...resultado });
    } catch (error) {
      console.error('❌ Error listando borradores (Back Office):', error);
      return res.status(500).json({ success: false, message: 'Error al obtener las solicitudes en curso' });
    }
  },

  async metricas(req, res) {
    try {
      const data = await BorradoresModel.metricas({ desde: req.query.desde, hasta: req.query.hasta });
      return res.json({ success: true, data });
    } catch (error) {
      console.error('❌ Error en métricas de borradores (Back Office):', error);
      return res.status(500).json({ success: false, message: 'Error al obtener las métricas de avance' });
    }
  },

  async detalle(req, res) {
    try {
      const id = idValido(req.params.id);
      if (!id) return res.status(400).json({ success: false, message: 'ID inválido' });
      const data = await BorradoresModel.obtenerDetalle(id);
      if (!data) return res.status(404).json({ success: false, message: 'La solicitud en curso ya no existe' });
      return res.json({ success: true, data });
    } catch (error) {
      console.error('❌ Error obteniendo borrador (Back Office):', error);
      return res.status(500).json({ success: false, message: 'Error al obtener la solicitud en curso' });
    }
  },

  async verDocumento(req, res) {
    try {
      const id = idValido(req.params.id);
      const documentoId = idValido(req.params.documentoId);
      if (!id || !documentoId) return res.status(400).json({ success: false, message: 'ID inválido' });
      const doc = await BorradoresModel.obtenerDocumento(id, documentoId);
      if (!doc || !fs.existsSync(doc.ruta_archivo)) {
        return res.status(404).json({ success: false, message: 'Documento no encontrado' });
      }
      res.setHeader('Content-Type', doc.tipo_mime);
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(doc.nombre_original)}`);
      return res.sendFile(doc.ruta_archivo);
    } catch (error) {
      console.error('❌ Error sirviendo documento de borrador (Back Office):', error);
      return res.status(500).json({ success: false, message: 'Error al obtener el documento' });
    }
  },

  /** Descarta la solicitud en curso (datos y archivos). El cliente puede volver a empezarla. */
  async eliminar(req, res) {
    try {
      const id = idValido(req.params.id);
      const motivo = String(req.body?.motivo || '').trim();
      if (!id) return res.status(400).json({ success: false, message: 'ID inválido' });
      if (!motivo) return res.status(400).json({ success: false, message: 'El motivo es obligatorio' });
      const clienteId = await BorradoresModel.obtenerClienteId(id);
      if (!clienteId) return res.status(404).json({ success: false, message: 'La solicitud en curso ya no existe' });
      await PolizaBorradorModel.eliminarPorCliente(clienteId);
      console.log(`🗑️ Borrador ${id} (cliente ${clienteId}) descartado por usuario ${req.user?.id}. Motivo: ${motivo}`);
      return res.json({ success: true, message: 'Solicitud en curso descartada' });
    } catch (error) {
      console.error('❌ Error descartando borrador (Back Office):', error);
      return res.status(500).json({ success: false, message: 'Error al descartar la solicitud en curso' });
    }
  },
};

module.exports = BorradoresBackOfficeController;
