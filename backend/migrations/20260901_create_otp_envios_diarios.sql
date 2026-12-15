-- Migración: crear `otp_envios_diarios`
-- Fecha: 2026-09-01
-- Descripción: tope diario de envíos de OTP por número de teléfono. Complementa
--              el rate limiter por IP+teléfono y el tope de reenvíos por ventana
--              (10 min). Objetivo: que un teléfono mal tipeado no pueda quemar
--              WhatsApp pago durante todo el día (hallazgo Etapa 1 "Exposición de
--              costo por teléfono mal tipeado" de la auditoría 2026-08-28).
--              La clave es el TELÉFONO (no el cliente): sigue al número aunque el
--              cliente corrija su fila. `fecha` se guarda en UTC.

CREATE TABLE IF NOT EXISTS otp_envios_diarios (
  telefono   VARCHAR(20) NOT NULL COMMENT 'Teléfono normalizado (+549...) al que se envió el OTP',
  fecha      DATE NOT NULL COMMENT 'Día del envío, en UTC',
  envios     INT NOT NULL DEFAULT 0 COMMENT 'Cantidad de OTP enviados a ese número ese día',
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  PRIMARY KEY (telefono, fecha)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
COMMENT='Tope diario de envíos de OTP por número (anti-abuso de costo WhatsApp)';

SELECT 'Migración create_otp_envios_diarios completada' AS resultado;
