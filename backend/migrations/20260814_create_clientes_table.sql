-- Migración: Crear tabla `clientes` para landing de autogestión (visitantes finales)
-- Fecha: 2026-08-14
-- Descripción: Cuenta separada de `users` (personal interno: vendedores, supervisores,
--              admin, backoffice). `clientes` representa visitantes que se autogestionan
--              desde la landing pública, validando su teléfono por WhatsApp (OTP) antes
--              de poder cotizar. Relación 1:1 opcional con `prospectos` vía prospecto_id,
--              que se completa recién cuando el cliente termina el paso "completar datos
--              y cotizar" (no se toca el schema de `prospectos`).

CREATE TABLE IF NOT EXISTS clientes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  prospecto_id INT NULL COMMENT 'FK a prospectos; NULL hasta que el cliente completa datos y se cotiza por primera vez',

  nombre VARCHAR(100) NOT NULL,
  apellido VARCHAR(100) NOT NULL,
  dni VARCHAR(20) NOT NULL COMMENT 'DNI argentino, 7-8 dígitos; es la clave de identidad del cliente',
  telefono VARCHAR(20) NOT NULL COMMENT 'Normalizado igual que prospectos.numero_contacto (+549...)',
  localidad VARCHAR(100) NOT NULL,

  telefono_verificado TINYINT(1) NOT NULL DEFAULT 0,
  telefono_verificado_at DATETIME NULL,

  otp_hash CHAR(64) NULL COMMENT 'HMAC-SHA256(codigo, CLIENTE_OTP_SECRET) del último código enviado',
  otp_expires_at DATETIME NULL,
  otp_intentos INT NOT NULL DEFAULT 0 COMMENT 'Intentos fallidos de validación del código actual',
  otp_lock_until DATETIME NULL COMMENT 'Bloqueo temporal tras 5 intentos fallidos',
  otp_reenvios INT NOT NULL DEFAULT 0 COMMENT 'Reenvíos en la ventana actual (throttling adicional al rate limiter)',
  otp_reenvios_ventana_inicio DATETIME NULL,

  estado ENUM('pendiente_verificacion', 'activo', 'bloqueado') NOT NULL DEFAULT 'pendiente_verificacion',

  ip_registro VARCHAR(45) NULL,
  user_agent_registro VARCHAR(255) NULL,
  ultimo_acceso_at DATETIME NULL,

  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  UNIQUE KEY uq_clientes_dni (dni) COMMENT 'Un cliente = un DNI; el teléfono NO es único (puede ser compartido por familiares)',
  KEY idx_clientes_telefono (telefono),
  KEY idx_clientes_prospecto (prospecto_id),
  KEY idx_clientes_otp_expires (otp_expires_at),

  CONSTRAINT fk_clientes_prospecto FOREIGN KEY (prospecto_id) REFERENCES prospectos(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
COMMENT='Cuentas de clientes autogestionados (landing pública). Tabla separada de users: users = personal interno, clientes = visitantes finales.';

SELECT 'Migración clientes completada exitosamente' AS resultado;
