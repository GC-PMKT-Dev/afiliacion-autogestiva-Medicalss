-- Carrito abandonado de la autogestión web.
--
-- Un "carrito abandonado" es un cliente de la landing (tabla clientes, se crea en
-- POST /clientes/iniciar) que NO generó póliza y cuya última actividad
-- (registro, cotización o autoguardado del borrador) tiene más de
-- CARRITO_ABANDONADO_MINUTOS (60 por defecto). El job
-- jobs/carritoAbandonadoJob.js lo detecta, guarda acá la foto de los datos que
-- se mandan (payload) y lo envía a CARRITO_ABANDONADO_URL.
--
-- Una fila por cliente: cada cliente se informa una sola vez. La fila sirve
-- también de cola de reintentos (estado / intentos / proximo_intento_at).
--
-- Estados:
--   pendiente  detectado, falta enviarlo (o reintentarlo)
--   enviado    el endpoint respondió 2xx
--   fallido    se agotaron los reintentos
--   descartado generó la póliza antes de que se lo enviara
--   simulado   sin CARRITO_ABANDONADO_URL: se detectó pero no se envió (prueba)

CREATE TABLE IF NOT EXISTS carrito_abandonado_envios (
  id INT(11) NOT NULL AUTO_INCREMENT,
  cliente_id INT(11) NOT NULL,
  prospecto_id INT(11) DEFAULT NULL COMMENT 'NULL si abandonó antes de cotizar',
  paso VARCHAR(30) NOT NULL COMMENT 'verificacion_telefono | cotizacion | seleccion_plan | solicitud',
  estado ENUM('pendiente', 'enviado', 'fallido', 'descartado', 'simulado') NOT NULL DEFAULT 'pendiente',
  intentos INT(11) NOT NULL DEFAULT 0,
  payload LONGTEXT NOT NULL COMMENT 'JSON enviado al endpoint externo',
  ultima_actividad_at DATETIME NOT NULL COMMENT 'Última actividad del cliente al detectarlo',
  proximo_intento_at DATETIME DEFAULT NULL,
  respuesta_status INT(11) DEFAULT NULL COMMENT 'HTTP status de la última respuesta (NULL si no hubo respuesta)',
  respuesta_detalle VARCHAR(1000) DEFAULT NULL,
  enviado_at DATETIME DEFAULT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_carrito_abandonado_cliente (cliente_id),
  KEY idx_carrito_abandonado_cola (estado, proximo_intento_at),
  CONSTRAINT fk_carrito_abandonado_cliente FOREIGN KEY (cliente_id) REFERENCES clientes (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Clientes de autogestión sin póliza informados al endpoint de carrito abandonado';

SELECT 'Migración carrito_abandonado_envios completada' AS resultado;
