/**
 * Utilidad para registrar historial de cambios en datos_personales de una póliza.
 * Se guarda en la tabla poliza_datos_historial.
 */

const db = require('../config/db');

// Campos de datos_personales que se auditan
const CAMPOS_AUDITADOS = [
  'nombre', 'apellido', 'dni', 'cuil', 'email', 'correo', 'telefono', 'celular',
  'direccion', 'numero', 'piso', 'dpto', 'localidad', 'cod_postal',
  'fecha_nacimiento', 'edad', 'sexo', 'estado_civil', 'nacionalidad',
  'condicion_iva', 'tipo_domicilio', 'tipo_afiliacion', 'forma_pago',
  'porcentaje_promocion', 'asesor', 'fecha_solicitud', 'mes_ingreso',
  'proximo_periodo_abonar', 'obra_social', 'obra_social_otra',
  'numero_poliza_vendedor', 'empresa_razon_social', 'empresa_cuit',
  'empresa_direccion', 'empresa_codigo_postal', 'empresa_localidad',
  'empresa_telefono', 'peso', 'altura'
];

/**
 * Compara dos objetos de datos_personales y persiste las diferencias.
 * @param {number} polizaId
 * @param {object} datosAnteriores - datos_personales ANTES del update
 * @param {object} datosNuevos    - datos_personales DESPUÉS del update
 * @param {number|null} usuarioId
 * @param {string} origen         - 'vendedor' | 'supervisor' | 'backoffice'
 */
async function registrarCambiosDatosPersonales(polizaId, datosAnteriores, datosNuevos, usuarioId = null, origen = 'sistema') {
  try {
    const cambios = [];

    for (const campo of CAMPOS_AUDITADOS) {
      const anterior = datosAnteriores[campo] !== undefined ? String(datosAnteriores[campo] ?? '') : '';
      const nuevo    = datosNuevos[campo]    !== undefined ? String(datosNuevos[campo]    ?? '') : '';
      if (anterior !== nuevo) {
        cambios.push([polizaId, campo, anterior || null, nuevo || null, usuarioId, origen]);
      }
    }

    if (cambios.length === 0) return;

    const placeholders = cambios.map(() => '(?, ?, ?, ?, ?, ?)').join(', ');
    const values = cambios.flat();

    await db.execute(
      `INSERT INTO poliza_datos_historial (poliza_id, campo, valor_anterior, valor_nuevo, usuario_id, origen) VALUES ${placeholders}`,
      values
    );

    console.log(`📋 Historial: ${cambios.length} cambio(s) registrado(s) en póliza ${polizaId} por ${origen}`);
  } catch (err) {
    // No interrumpir el flujo principal si falla el historial
    console.error('⚠️ Error registrando historial de datos:', err.message);
  }
}

module.exports = { registrarCambiosDatosPersonales };
