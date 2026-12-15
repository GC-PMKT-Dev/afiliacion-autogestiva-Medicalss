// Runner puntual para la migración 20260903_add_medio_pago_to_cotizaciones.sql.
// Idempotente: si las columnas ya existen, no hace nada.
const db = require('../config/db');

(async () => {
  const dbName = process.env.DB_NAME;
  const [existentes] = await db.query(
    `SELECT COLUMN_NAME FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'cotizaciones'
       AND COLUMN_NAME IN ('medio_pago', 'descuento_medio_pago')`,
    [dbName],
  );
  const yaEstan = new Set(existentes.map((r) => r.COLUMN_NAME));

  const stmts = [];
  if (!yaEstan.has('medio_pago')) {
    stmts.push(
      `ALTER TABLE cotizaciones ADD COLUMN medio_pago VARCHAR(30) NULL
       COMMENT 'Medio de pago elegido en autogestión web' AFTER total_final`,
    );
  }
  if (!yaEstan.has('descuento_medio_pago')) {
    stmts.push(
      `ALTER TABLE cotizaciones ADD COLUMN descuento_medio_pago DECIMAL(4,3) NULL
       COMMENT 'Fracción de descuento aplicada por el medio de pago (0.20 = 20%)'`,
    );
  }

  if (stmts.length === 0) {
    console.log('✅ Nada que hacer: las columnas medio_pago / descuento_medio_pago ya existen.');
    process.exit(0);
  }

  for (const s of stmts) {
    await db.query(s);
    console.log('✔ aplicado:', s.replace(/\s+/g, ' ').trim().slice(0, 90) + '…');
  }

  const [check] = await db.query(
    `SELECT COLUMN_NAME c, COLUMN_TYPE t, IS_NULLABLE n FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'cotizaciones'
       AND COLUMN_NAME IN ('medio_pago', 'descuento_medio_pago')`,
    [dbName],
  );
  console.log('✅ Migración OK. Columnas:', JSON.stringify(check));
  process.exit(0);
})().catch((e) => {
  console.error('❌ Error en la migración:', e.code || '', e.message);
  process.exit(1);
});
