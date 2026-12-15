-- Migración: medio de pago en `cotizaciones` (afiliación online)
-- Fecha: 2026-09-03
-- Descripción: el cotizador de autogestión ahora pide el medio de pago y aplica
--              un descuento sobre la cuota (efectivo/transferencia 20%, débito
--              CBU 35%, débito tarjeta 45%). `total_final` y los `precio_final`
--              de cotizaciones_detalles se guardan YA con ese descuento aplicado.
--              El flujo de vendedor deja estas columnas en NULL.

ALTER TABLE cotizaciones
  ADD COLUMN medio_pago VARCHAR(30) NULL
    COMMENT 'Medio de pago elegido en autogestión web'
    AFTER total_final,
  ADD COLUMN descuento_medio_pago DECIMAL(4,3) NULL
    COMMENT 'Fracción de descuento aplicada por el medio de pago (0.20 = 20%)';

SELECT 'Migración add_medio_pago_to_cotizaciones completada' AS resultado;
