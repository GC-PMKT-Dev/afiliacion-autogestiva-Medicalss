// Medios de pago de la afiliación online. El descuento de cada uno NO está
// hardcodeado: sale de la tabla `promociones` (columna `medios_pago`, un SET con
// los `value` de abajo — ver migrations/20260911_alter_promociones_medios_pago.js).
// Un medio sin promo activa vinculada no se ofrece en el cotizador.
// Espejo de labels en frontend/lib/medios-pago.ts — mantener en sync.

const db = require('./db');

const MEDIOS_PAGO = [
  { value: 'efectivo', label: 'Efectivo' },
  { value: 'transferencia', label: 'Transferencia bancaria' },
  { value: 'debito_cbu', label: 'Débito automático en cuenta (CBU)' },
  { value: 'debito_tarjeta', label: 'Débito automático de tarjeta de crédito | Mercado Pago' },
];

/**
 * Medios con al menos una promo activa de tipo descuento vinculada, en el orden
 * del catálogo, con `descuento` como fracción (0.35 = 35%). Si un medio tiene
 * más de una promo activa, gana la de mayor porcentaje.
 */
async function obtenerMediosPagoDisponibles() {
  const [promos] = await db.query(
    `SELECT descuento_porcentaje, medios_pago FROM promociones
     WHERE activa = 1 AND tipo = 'descuento' AND medios_pago IS NOT NULL AND medios_pago <> ''`
  );
  return MEDIOS_PAGO.flatMap((m) => {
    const pcts = promos
      .filter((p) => String(p.medios_pago).split(',').includes(m.value))
      .map((p) => Number(p.descuento_porcentaje));
    return pcts.length ? [{ ...m, descuento: Math.max(...pcts) / 100 }] : [];
  });
}

/** Descuento vigente del medio (fracción); 0 si no tiene promo activa. */
async function descuentoDeMedioPago(value) {
  const m = (await obtenerMediosPagoDisponibles()).find((x) => x.value === value);
  return m ? m.descuento : 0;
}

module.exports = { MEDIOS_PAGO, obtenerMediosPagoDisponibles, descuentoDeMedioPago };
