-- Cober Flow (venta autogestiva por WhatsApp) — estado de sesión conversacional.
--
-- Reemplaza el Map en memoria + setTimeout del bot original: acá el estado y el
-- timer de "ofrecer planes" viven en la DB para sobrevivir reinicios del
-- contenedor (deploy.sh hace `docker compose restart` en cada cambio de JS).
--
-- Una fila por teléfono. Se borra al terminar el flujo o al expirar (job de sweep).

CREATE TABLE IF NOT EXISTS `cober_flow_sesiones` (
  `telefono`           VARCHAR(20)  NOT NULL,
  `estado`             VARCHAR(48)  NOT NULL DEFAULT 'START',
  `data`               JSON         NULL COMMENT 'Datos temporales del flujo + transcript + conversacion_id',
  `planes_ofrecer_at`  DATETIME     NULL COMMENT 'Cuándo mandar la lista de planes (espera de 2-3 min tras el catálogo)',
  `opt_out`            TINYINT(1)   NOT NULL DEFAULT 0,
  `last_bot_message`   TEXT         NULL COMMENT 'Último texto plano enviado por el bot (dedupe 30s)',
  `last_bot_at`        DATETIME     NULL,
  `created_at`         DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`         DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`telefono`),
  KEY `idx_cober_flow_planes_ofrecer` (`planes_ofrecer_at`),
  KEY `idx_cober_flow_updated` (`updated_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
