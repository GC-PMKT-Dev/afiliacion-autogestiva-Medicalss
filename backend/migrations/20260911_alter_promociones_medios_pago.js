// Migración: vincula cada promoción con los medios de pago de la afiliación
// online (config/mediosPagoAutogestion.js). El cotizador de autogestión sólo
// ofrece los medios que tienen una promo activa vinculada, con el % de la DB.
// Una promo puede cubrir varios medios (SET), p.ej. "Promo General" →
// efectivo + transferencia. NULL = la promo no aplica al cotizador.
// Ejecutar: node backend/migrations/20260911_alter_promociones_medios_pago.js

require('dotenv').config({ path: __dirname + '/../.env' });
const db = require('../config/db');

// Vínculos iniciales. Se matchea por id Y nombre para no pisar nada en una DB
// donde esos ids sean otras promos, y sólo si todavía no tienen medios cargados.
const VINCULOS = [
  { id: 6, nombre: 'Adhesión a DA en cuenta', medios: 'debito_cbu' },
  { id: 7, nombre: 'Promo Debito Automatico TC', medios: 'debito_tarjeta' },
  { id: 8, nombre: 'Promo General', medios: 'efectivo,transferencia' },
];

async function main() {
  try {
    await db.query(`
      ALTER TABLE promociones
        ADD COLUMN IF NOT EXISTS medios_pago SET('efectivo','transferencia','debito_cbu','debito_tarjeta') NULL AFTER tipo
    `);
    console.log('✅ promociones: columna medios_pago agregada');

    for (const v of VINCULOS) {
      const [r] = await db.query(
        'UPDATE promociones SET medios_pago = ? WHERE id = ? AND nombre = ? AND medios_pago IS NULL',
        [v.medios, v.id, v.nombre]
      );
      console.log(`   ${r.affectedRows ? '✅' : '—'} promo ${v.id} (${v.nombre}) → ${v.medios}`);
    }
    process.exit(0);
  } catch (error) {
    console.error('❌ Error en migración de medios_pago de promociones:', error);
    process.exit(1);
  }
}

if (require.main === module) main();
