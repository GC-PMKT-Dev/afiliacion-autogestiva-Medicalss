-- Módulo de recontacto por WhatsApp (backoffice de prospectos).
--
-- Usa un número/cuenta de Twilio AISLADOS de whatsappService.js (cotización/
-- póliza/contacto automático) y de whatsappOtpService.js (Cober Flow / OTP de
-- la landing) — ver TWILIO_RECONTACTO_* en backend/.env. El teléfono se guarda
-- ya normalizado (formato "549XXXXXXXXXX", sin "+", igual que produce
-- normalizarTelefono() en whatsappWebhookController.js) para poder matchear
-- directo contra el "From" que manda Twilio en el webhook entrante.
--
-- Regla de negocio: al crear la conversación (botón "Recontactar") queda en
-- estado 'esperando_respuesta' — el módulo de WhatsApp del backoffice sólo
-- puede MOSTRAR el mensaje de recontacto enviado, no escribir. Cuando llega
-- el primer mensaje entrante del prospecto la conversación pasa a 'abierta'
-- y ahí se habilita responder en formato libre.

CREATE TABLE IF NOT EXISTS recontacto_conversaciones (
    id INT PRIMARY KEY AUTO_INCREMENT,
    prospecto_id INT NOT NULL,
    telefono VARCHAR(20) NOT NULL,
    usuario_id INT NULL COMMENT 'Usuario de BackOffice que disparó el recontacto',
    estado ENUM('esperando_respuesta', 'abierta', 'cerrada') NOT NULL DEFAULT 'esperando_respuesta',
    ultima_actividad TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    INDEX idx_recontacto_prospecto (prospecto_id),
    INDEX idx_recontacto_telefono (telefono),
    INDEX idx_recontacto_estado (estado),

    FOREIGN KEY (prospecto_id) REFERENCES prospectos(id) ON DELETE CASCADE,
    FOREIGN KEY (usuario_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS recontacto_mensajes (
    id INT PRIMARY KEY AUTO_INCREMENT,
    conversacion_id INT NOT NULL,
    mensaje TEXT NOT NULL,
    direccion ENUM('saliente', 'entrante') NOT NULL,
    origen ENUM('recontacto', 'backoffice', 'prospecto') NOT NULL COMMENT 'recontacto = template inicial; backoffice = respuesta humana; prospecto = entrante',
    usuario_id INT NULL COMMENT 'Usuario de BackOffice que escribió el mensaje (sólo origen=backoffice)',
    twilio_message_sid VARCHAR(100) NULL,
    estado_entrega ENUM('pendiente', 'enviado', 'entregado', 'leido', 'fallido') NOT NULL DEFAULT 'pendiente',
    error_detalle VARCHAR(255) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    INDEX idx_recontacto_msj_conversacion (conversacion_id),
    INDEX idx_recontacto_msj_twilio_sid (twilio_message_sid),
    INDEX idx_recontacto_msj_created_at (created_at),

    FOREIGN KEY (conversacion_id) REFERENCES recontacto_conversaciones(id) ON DELETE CASCADE,
    FOREIGN KEY (usuario_id) REFERENCES users(id) ON DELETE SET NULL
);
