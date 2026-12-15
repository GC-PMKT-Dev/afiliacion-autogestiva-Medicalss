-- Esquema base de la DB (solo estructura, sin datos), generado a partir del
-- ambiente de testing el 2026-12-15 con mysqldump --no-data. Lo corre MySQL
-- automáticamente al crear el contenedor local (docker-entrypoint-initdb.d).


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;
DROP TABLE IF EXISTS `asignacion_comentarios`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `asignacion_comentarios` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `id_asignacion` int(11) NOT NULL,
  `comentario` text NOT NULL,
  `fecha` datetime DEFAULT current_timestamp(),
  `autor_id` int(11) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `id_asignacion` (`id_asignacion`),
  KEY `autor_id` (`autor_id`),
  CONSTRAINT `asignacion_comentarios_ibfk_1` FOREIGN KEY (`id_asignacion`) REFERENCES `asignaciones` (`id`),
  CONSTRAINT `asignacion_comentarios_ibfk_2` FOREIGN KEY (`autor_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=39 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `asignaciones`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `asignaciones` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `id_prospecto` int(11) NOT NULL,
  `id_vendedor` int(11) NOT NULL,
  `asignado_por` int(11) DEFAULT NULL,
  `fecha_asignacion` timestamp NULL DEFAULT current_timestamp(),
  `estado` enum('Lead','1º Contacto','WhatsApp enviado','Llamada telefónica','Conversación iniciada por WhatsApp','Promoción aplicada','Calificado Cotización','Calificado Póliza','Calificado Pago','Póliza iniciada','Póliza generada','Póliza enviada a supervisor','Póliza pendiente a firma','Póliza firmada','Venta','No Interesado','Fuera de zona','Fuera de edad','Preexistencia','Reafiliación','No contesta','prueba interna','Ya es socio','Busca otra Cobertura','Teléfono erróneo','No le interesa (económico)','No le interesa cartilla','No busca cobertura médica','Dato repetido') DEFAULT 'Lead',
  `fecha_estado` datetime DEFAULT current_timestamp(),
  `comentario` text DEFAULT NULL,
  `visible_refrito` tinyint(1) NOT NULL DEFAULT 0 COMMENT 'Indica si el refrito está visible (1) o en cola (0) para el vendedor',
  PRIMARY KEY (`id`),
  KEY `fk_vendedor` (`id_vendedor`),
  KEY `fk_asignador` (`asignado_por`),
  KEY `fk_prospecto` (`id_prospecto`),
  KEY `idx_asig_visible_refrito` (`id_vendedor`,`visible_refrito`),
  CONSTRAINT `fk_asignador` FOREIGN KEY (`asignado_por`) REFERENCES `users` (`id`),
  CONSTRAINT `fk_prospecto` FOREIGN KEY (`id_prospecto`) REFERENCES `prospectos` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_vendedor` FOREIGN KEY (`id_vendedor`) REFERENCES `users` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=2570 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `categorias_config`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `categorias_config` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `nombre` varchar(50) NOT NULL,
  `descripcion` text DEFAULT NULL,
  `capacidad_maxima` int(11) NOT NULL DEFAULT 50,
  `prioridad` int(11) NOT NULL DEFAULT 1,
  `activa` tinyint(1) DEFAULT 1,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `nombre` (`nombre`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `categorias_edad`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `categorias_edad` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `nombre` varchar(50) NOT NULL,
  `edad_min` int(11) NOT NULL,
  `edad_max` int(11) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `categorias_monotributo`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `categorias_monotributo` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `letra` char(1) NOT NULL,
  `aporte_presuntivo` decimal(12,2) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=12 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `chat_conversaciones_whatsapp`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `chat_conversaciones_whatsapp` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `numero_conversacion` varchar(50) NOT NULL,
  `telefono` varchar(20) NOT NULL,
  `prospecto_id` int(11) DEFAULT NULL,
  `poliza_id` int(11) DEFAULT NULL,
  `vendedor_id` int(11) NOT NULL,
  `estado` enum('activa','pausada','cerrada') DEFAULT 'activa',
  `tipo_origen` enum('cotizacion','poliza','manual') NOT NULL,
  `twilio_conversation_sid` varchar(100) DEFAULT NULL,
  `ultima_actividad` timestamp NULL DEFAULT current_timestamp(),
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `numero_conversacion` (`numero_conversacion`),
  KEY `idx_telefono` (`telefono`),
  KEY `idx_vendedor` (`vendedor_id`),
  KEY `idx_estado` (`estado`),
  KEY `idx_prospecto` (`prospecto_id`),
  KEY `idx_poliza` (`poliza_id`),
  KEY `idx_chat_prospecto_estado` (`prospecto_id`,`estado`),
  KEY `idx_chat_telefono_normalizado` (`telefono`),
  CONSTRAINT `chat_conversaciones_whatsapp_ibfk_1` FOREIGN KEY (`vendedor_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `chat_conversaciones_whatsapp_ibfk_2` FOREIGN KEY (`prospecto_id`) REFERENCES `prospectos` (`id`) ON DELETE SET NULL,
  CONSTRAINT `chat_conversaciones_whatsapp_ibfk_3` FOREIGN KEY (`poliza_id`) REFERENCES `polizas` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `chat_estados`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `chat_estados` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `conversacion_id` int(11) NOT NULL,
  `estado_anterior` enum('activa','pausada','cerrada') DEFAULT NULL,
  `estado_nuevo` enum('activa','pausada','cerrada') DEFAULT NULL,
  `motivo` varchar(255) DEFAULT NULL,
  `changed_by` int(11) NOT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_conversacion` (`conversacion_id`),
  KEY `idx_created_at` (`created_at`),
  KEY `changed_by` (`changed_by`),
  CONSTRAINT `chat_estados_ibfk_1` FOREIGN KEY (`conversacion_id`) REFERENCES `chat_conversaciones_whatsapp` (`id`) ON DELETE CASCADE,
  CONSTRAINT `chat_estados_ibfk_2` FOREIGN KEY (`changed_by`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `chat_mensajes`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `chat_mensajes` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `conversacion_id` int(11) NOT NULL,
  `mensaje` text NOT NULL,
  `tipo` enum('enviado','recibido','sistema') NOT NULL,
  `origen` enum('vendedor','cliente','sistema','whatsapp') NOT NULL,
  `twilio_message_sid` varchar(100) DEFAULT NULL,
  `estado_entrega` enum('pendiente','enviado','entregado','leido','fallido') DEFAULT 'pendiente',
  `metadata` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`metadata`)),
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `archivo_url` varchar(500) DEFAULT NULL COMMENT 'URL pública del archivo adjunto',
  `archivo_tipo` varchar(100) DEFAULT NULL COMMENT 'MIME type del archivo (image/jpeg, application/pdf, etc)',
  `archivo_nombre` varchar(255) DEFAULT NULL COMMENT 'Nombre original del archivo',
  `archivo_tamaño` int(11) DEFAULT NULL COMMENT 'Tamaño del archivo en bytes',
  PRIMARY KEY (`id`),
  KEY `idx_conversacion` (`conversacion_id`),
  KEY `idx_tipo` (`tipo`),
  KEY `idx_created_at` (`created_at`),
  KEY `idx_twilio_sid` (`twilio_message_sid`),
  KEY `idx_archivo_url` (`archivo_url`),
  CONSTRAINT `chat_mensajes_ibfk_1` FOREIGN KEY (`conversacion_id`) REFERENCES `chat_conversaciones_whatsapp` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=57 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb3 */ ;
/*!50003 SET character_set_results = utf8mb3 */ ;
/*!50003 SET collation_connection  = utf8mb3_general_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'STRICT_TRANS_TABLES,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER IF NOT EXISTS actualizar_actividad_conversacion 
AFTER INSERT ON chat_mensajes
FOR EACH ROW
BEGIN
    UPDATE chat_conversaciones_whatsapp 
    SET ultima_actividad = NOW() 
    WHERE id = NEW.conversacion_id;
END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
DROP TABLE IF EXISTS `chat_plantillas`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `chat_plantillas` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `nombre` varchar(100) NOT NULL,
  `contenido` text NOT NULL,
  `categoria` enum('saludo','seguimiento','cierre','informacion','personalizado') DEFAULT 'personalizado',
  `vendedor_id` int(11) DEFAULT NULL,
  `activa` tinyint(1) DEFAULT 1,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_categoria` (`categoria`),
  KEY `idx_vendedor` (`vendedor_id`),
  CONSTRAINT `chat_plantillas_ibfk_1` FOREIGN KEY (`vendedor_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `chatbot_conversaciones`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `chatbot_conversaciones` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `usuario_id` int(11) NOT NULL,
  `prospecto_id` int(11) DEFAULT NULL,
  `estado` enum('en_progreso','completada','abandonada') DEFAULT 'en_progreso',
  `creado_en` datetime NOT NULL,
  `actualizado_en` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `usuario_id` (`usuario_id`),
  KEY `chatbot_conversaciones_ibfk_2` (`prospecto_id`),
  CONSTRAINT `chatbot_conversaciones_ibfk_1` FOREIGN KEY (`usuario_id`) REFERENCES `users` (`id`),
  CONSTRAINT `chatbot_conversaciones_ibfk_2` FOREIGN KEY (`prospecto_id`) REFERENCES `prospectos` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `chatbot_mensajes`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `chatbot_mensajes` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `conversacion_id` int(11) NOT NULL,
  `rol` enum('system','user','assistant','function') NOT NULL,
  `contenido` text NOT NULL,
  `creado_en` datetime NOT NULL,
  PRIMARY KEY (`id`),
  KEY `conversacion_id` (`conversacion_id`),
  CONSTRAINT `chatbot_mensajes_ibfk_1` FOREIGN KEY (`conversacion_id`) REFERENCES `chatbot_conversaciones` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `chatbot_vendedor_conversaciones`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `chatbot_vendedor_conversaciones` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `vendedor_id` int(11) NOT NULL,
  `titulo` varchar(255) DEFAULT 'Nueva consulta',
  `estado` enum('activa','finalizada') DEFAULT 'activa',
  `creado_en` timestamp NOT NULL DEFAULT current_timestamp(),
  `actualizado_en` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `vendedor_id` (`vendedor_id`),
  KEY `idx_estado` (`estado`),
  KEY `idx_creado_en` (`creado_en`),
  CONSTRAINT `chatbot_vendedor_conversaciones_vendedor_fk` FOREIGN KEY (`vendedor_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `chatbot_vendedor_mensajes`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `chatbot_vendedor_mensajes` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `conversacion_id` int(11) NOT NULL,
  `rol` enum('user','assistant') NOT NULL,
  `contenido` text NOT NULL,
  `tipo_consulta` varchar(50) DEFAULT NULL COMMENT 'precios, promociones, prestadores, comparacion',
  `datos_consulta` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL COMMENT 'Datos específicos de la consulta' CHECK (json_valid(`datos_consulta`)),
  `creado_en` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `conversacion_id` (`conversacion_id`),
  KEY `idx_rol` (`rol`),
  KEY `idx_tipo_consulta` (`tipo_consulta`),
  KEY `idx_creado_en` (`creado_en`),
  CONSTRAINT `chatbot_vendedor_mensajes_conversacion_fk` FOREIGN KEY (`conversacion_id`) REFERENCES `chatbot_vendedor_conversaciones` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `clientes`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `clientes` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `prospecto_id` int(11) DEFAULT NULL COMMENT 'FK a prospectos; NULL hasta que el cliente completa datos y se cotiza por primera vez',
  `nombre` varchar(100) NOT NULL,
  `apellido` varchar(100) NOT NULL,
  `dni` varchar(20) DEFAULT NULL COMMENT 'DNI argentino, 7-8 dígitos. Opcional hasta que genera la solicitud (alta por teléfono verificado)',
  `telefono` varchar(20) NOT NULL COMMENT 'Normalizado igual que prospectos.numero_contacto (+549...)',
  `localidad` varchar(100) NOT NULL,
  `correo` varchar(150) DEFAULT NULL COMMENT 'Email opcional capturado en /iniciar; canal de confirmación al cliente',
  `telefono_verificado` tinyint(1) NOT NULL DEFAULT 0,
  `telefono_verificado_at` datetime DEFAULT NULL,
  `otp_hash` char(64) DEFAULT NULL COMMENT 'HMAC-SHA256(codigo, CLIENTE_OTP_SECRET) del último código enviado',
  `otp_expires_at` datetime DEFAULT NULL,
  `otp_intentos` int(11) NOT NULL DEFAULT 0 COMMENT 'Intentos fallidos de validación del código actual',
  `otp_lock_until` datetime DEFAULT NULL COMMENT 'Bloqueo temporal tras 5 intentos fallidos',
  `otp_reenvios` int(11) NOT NULL DEFAULT 0 COMMENT 'Reenvíos en la ventana actual (throttling adicional al rate limiter)',
  `otp_reenvios_ventana_inicio` datetime DEFAULT NULL,
  `estado` enum('pendiente_verificacion','activo','bloqueado') NOT NULL DEFAULT 'pendiente_verificacion',
  `ip_registro` varchar(45) DEFAULT NULL,
  `user_agent_registro` varchar(255) DEFAULT NULL,
  `ultimo_acceso_at` datetime DEFAULT NULL,
  `created_at` datetime DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_clientes_dni` (`dni`) COMMENT 'Un cliente = un DNI; el teléfono NO es único (puede ser compartido por familiares)',
  KEY `idx_clientes_telefono` (`telefono`),
  KEY `idx_clientes_prospecto` (`prospecto_id`),
  KEY `idx_clientes_otp_expires` (`otp_expires_at`),
  CONSTRAINT `fk_clientes_prospecto` FOREIGN KEY (`prospecto_id`) REFERENCES `prospectos` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=95 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Cuentas de clientes autogestionados (landing pública). Tabla separada de users: users = personal interno, clientes = visitantes finales.';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `cober_flow_sesiones`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `cober_flow_sesiones` (
  `telefono` varchar(20) NOT NULL,
  `estado` varchar(48) NOT NULL DEFAULT 'START',
  `data` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL COMMENT 'Datos temporales del flujo + transcript + conversacion_id' CHECK (json_valid(`data`)),
  `planes_ofrecer_at` datetime DEFAULT NULL COMMENT 'Cuándo mandar la lista de planes (espera de 2-3 min tras el catálogo)',
  `opt_out` tinyint(1) NOT NULL DEFAULT 0,
  `last_bot_message` text DEFAULT NULL COMMENT 'Último texto plano enviado por el bot (dedupe 30s)',
  `last_bot_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`telefono`),
  KEY `idx_cober_flow_planes_ofrecer` (`planes_ofrecer_at`),
  KEY `idx_cober_flow_updated` (`updated_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `cotizaciones`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `cotizaciones` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `prospecto_id` int(11) NOT NULL,
  `plan_id` int(11) NOT NULL,
  `total_bruto` decimal(12,2) NOT NULL,
  `total_descuento` decimal(10,2) DEFAULT 0.00,
  `descuento_promocion` decimal(10,2) DEFAULT 0.00,
  `total_final` decimal(12,2) NOT NULL,
  `medio_pago` varchar(30) DEFAULT NULL COMMENT 'Medio de pago elegido en autogestión web',
  `anio` int(11) NOT NULL,
  `fecha` datetime DEFAULT current_timestamp(),
  `promocion_id` int(11) DEFAULT NULL,
  `total_descuento_aporte` decimal(10,2) NOT NULL DEFAULT 0.00,
  `total_descuento_promocion` decimal(10,2) NOT NULL DEFAULT 0.00,
  `descuento_medio_pago` decimal(4,3) DEFAULT NULL COMMENT 'Fracción de descuento aplicada por el medio de pago (0.20 = 20%)',
  PRIMARY KEY (`id`),
  KEY `plan_id` (`plan_id`),
  KEY `cotizaciones_ibfk_1` (`prospecto_id`),
  CONSTRAINT `cotizaciones_ibfk_1` FOREIGN KEY (`prospecto_id`) REFERENCES `prospectos` (`id`) ON DELETE CASCADE,
  CONSTRAINT `cotizaciones_ibfk_2` FOREIGN KEY (`plan_id`) REFERENCES `planes` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=10773 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `cotizaciones_detalles`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `cotizaciones_detalles` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `cotizacion_id` int(11) NOT NULL,
  `persona` varchar(255) NOT NULL,
  `vinculo` varchar(50) NOT NULL,
  `edad` int(11) NOT NULL,
  `tipo_afiliacion_id` int(11) NOT NULL,
  `precio_base` decimal(12,2) NOT NULL,
  `descuento_aporte` decimal(12,2) NOT NULL,
  `descuento_promocion` decimal(10,2) DEFAULT 0.00,
  `promocion_aplicada` varchar(255) DEFAULT NULL,
  `precio_final` decimal(12,2) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `cotizaciones_detalles_ibfk_1` (`cotizacion_id`),
  CONSTRAINT `cotizaciones_detalles_ibfk_1` FOREIGN KEY (`cotizacion_id`) REFERENCES `cotizaciones` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=11081 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `cupones_pago`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `cupones_pago` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `cotizacion_id` int(11) NOT NULL,
  `prospecto_id` int(11) NOT NULL,
  `preferencia_id` varchar(255) NOT NULL,
  `payment_id` varchar(255) DEFAULT NULL,
  `checkout_url` text NOT NULL,
  `external_reference` varchar(255) NOT NULL,
  `total` decimal(10,2) NOT NULL,
  `fecha_vencimiento` datetime NOT NULL,
  `estado` enum('activo','pendiente','pagado','rechazado','cancelado','expirado') DEFAULT 'activo',
  `estado_pago` varchar(50) DEFAULT NULL COMMENT 'Estado del pago en MercadoPago',
  `primer_envio_whatsapp` datetime DEFAULT NULL,
  `ultimo_envio_whatsapp` datetime DEFAULT NULL,
  `contador_envios` int(11) DEFAULT 0,
  `fecha_pago` datetime DEFAULT NULL,
  `metadatos` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL COMMENT 'Metadatos adicionales de MercadoPago' CHECK (json_valid(`metadatos`)),
  `fecha_creacion` datetime DEFAULT current_timestamp(),
  `fecha_actualizacion` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_cotizacion_id` (`cotizacion_id`),
  KEY `idx_prospecto_id` (`prospecto_id`),
  KEY `idx_preferencia_id` (`preferencia_id`),
  KEY `idx_external_reference` (`external_reference`),
  KEY `idx_estado` (`estado`),
  KEY `idx_fecha_vencimiento` (`fecha_vencimiento`),
  CONSTRAINT `cupones_pago_ibfk_1` FOREIGN KEY (`cotizacion_id`) REFERENCES `cotizaciones` (`id`) ON DELETE CASCADE,
  CONSTRAINT `cupones_pago_ibfk_2` FOREIGN KEY (`prospecto_id`) REFERENCES `prospectos` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Cupones de pago generados con MercadoPago para cotizaciones';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `distribucion_round_robin`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `distribucion_round_robin` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `categoria_id` int(11) NOT NULL,
  `ultimo_vendedor_id` int(11) DEFAULT NULL,
  `fecha_ultima_asignacion` timestamp NULL DEFAULT NULL,
  `posicion_en_secuencia` int(11) DEFAULT 0,
  `contador_ronda` int(11) DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `categoria_id` (`categoria_id`),
  KEY `fk_ultimo_vendedor` (`ultimo_vendedor_id`),
  KEY `idx_posicion_secuencia` (`posicion_en_secuencia`),
  KEY `idx_contador_ronda` (`contador_ronda`),
  CONSTRAINT `fk_categoria_distribucion` FOREIGN KEY (`categoria_id`) REFERENCES `categorias_config` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_ultimo_vendedor` FOREIGN KEY (`ultimo_vendedor_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=1912 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `familiares`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `familiares` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `prospecto_id` int(11) NOT NULL,
  `vinculo` varchar(50) NOT NULL,
  `nombre` varchar(100) NOT NULL,
  `edad` int(11) DEFAULT NULL,
  `tipo_afiliacion_id` int(11) DEFAULT NULL,
  `sueldo_bruto` decimal(15,2) DEFAULT NULL,
  `categoria_monotributo` varchar(20) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `familiares_ibfk_1` (`prospecto_id`),
  CONSTRAINT `familiares_ibfk_1` FOREIGN KEY (`prospecto_id`) REFERENCES `prospectos` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=160 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `funnel_eventos`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `funnel_eventos` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `sesion_id` varchar(40) NOT NULL,
  `visitante_id` varchar(40) DEFAULT NULL,
  `evento` varchar(40) NOT NULL,
  `pantalla` varchar(60) DEFAULT NULL,
  `campo` varchar(100) DEFAULT NULL,
  `etiqueta` varchar(120) DEFAULT NULL,
  `valor` int(10) unsigned DEFAULT NULL,
  `motivo` varchar(60) DEFAULT NULL,
  `dispositivo` varchar(10) DEFAULT NULL,
  `creado_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `pos_x` smallint(5) unsigned DEFAULT NULL,
  `pos_y` smallint(5) unsigned DEFAULT NULL,
  `ancho_vista` smallint(5) unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_fecha` (`creado_at`),
  KEY `idx_evento_fecha` (`evento`,`creado_at`),
  KEY `idx_sesion` (`sesion_id`,`creado_at`),
  KEY `idx_visitante` (`visitante_id`,`creado_at`)
) ENGINE=InnoDB AUTO_INCREMENT=2677 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `grupos_familiares`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `grupos_familiares` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `prospecto_id` int(11) NOT NULL,
  `tipo_grupo` varchar(30) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `grupos_familiares_ibfk_1` (`prospecto_id`)
) ENGINE=InnoDB AUTO_INCREMENT=11784 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `historial_acciones`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `historial_acciones` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `id_prospecto` int(11) NOT NULL,
  `id_vendedor` int(11) NOT NULL,
  `accion` varchar(100) NOT NULL,
  `descripcion` text DEFAULT NULL,
  `fecha` datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `id_vendedor` (`id_vendedor`),
  KEY `historial_acciones_ibfk_1` (`id_prospecto`),
  CONSTRAINT `historial_acciones_ibfk_2` FOREIGN KEY (`id_vendedor`) REFERENCES `users` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=1065 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `listas_precios`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `listas_precios` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `categoria_id` int(11) NOT NULL,
  `plan_id` int(11) NOT NULL,
  `precio` decimal(12,2) NOT NULL,
  `anio` int(11) NOT NULL,
  `tipo_familia_id` int(11) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `categoria_id` (`categoria_id`),
  KEY `plan_id` (`plan_id`),
  KEY `fk_tipo_familia` (`tipo_familia_id`),
  CONSTRAINT `fk_tipo_familia` FOREIGN KEY (`tipo_familia_id`) REFERENCES `tipo_familia` (`id`),
  CONSTRAINT `listas_precios_ibfk_1` FOREIGN KEY (`categoria_id`) REFERENCES `categorias_edad` (`id`),
  CONSTRAINT `listas_precios_ibfk_2` FOREIGN KEY (`plan_id`) REFERENCES `planes` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=465 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `localidades`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `localidades` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `nombre` varchar(100) NOT NULL,
  `provincia_id` int(11) DEFAULT NULL,
  `codigo_postal` varchar(10) DEFAULT NULL,
  `activo` tinyint(1) DEFAULT 1,
  PRIMARY KEY (`id`),
  KEY `idx_nombre` (`nombre`)
) ENGINE=InnoDB AUTO_INCREMENT=73 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `nacionalidades`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `nacionalidades` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `nombre` varchar(100) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `nombre` (`nombre`)
) ENGINE=InnoDB AUTO_INCREMENT=194 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `otp_envios_diarios`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `otp_envios_diarios` (
  `telefono` varchar(20) NOT NULL COMMENT 'Teléfono normalizado (+549...) al que se envió el OTP',
  `fecha` date NOT NULL COMMENT 'Día del envío, en UTC',
  `envios` int(11) NOT NULL DEFAULT 0 COMMENT 'Cantidad de OTP enviados a ese número ese día',
  `updated_at` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`telefono`,`fecha`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Tope diario de envíos de OTP por número (anti-abuso de costo WhatsApp)';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `planes`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `planes` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `nombre` varchar(50) NOT NULL,
  `descripcion` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `planes_prestadores`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `planes_prestadores` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `plan_id` int(11) NOT NULL,
  `prestador_id` int(11) NOT NULL,
  `tipo_cobertura` enum('completa','parcial','emergencia') DEFAULT 'completa',
  `porcentaje_cobertura` decimal(5,2) DEFAULT 100.00,
  `copago` decimal(10,2) DEFAULT 0.00,
  `activo` tinyint(1) DEFAULT 1,
  `fecha_desde` date DEFAULT NULL,
  `fecha_hasta` date DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_plan_prestador` (`plan_id`,`prestador_id`),
  KEY `prestador_id` (`prestador_id`),
  KEY `idx_activo` (`activo`),
  CONSTRAINT `planes_prestadores_ibfk_1` FOREIGN KEY (`plan_id`) REFERENCES `planes` (`id`) ON DELETE CASCADE,
  CONSTRAINT `planes_prestadores_ibfk_2` FOREIGN KEY (`prestador_id`) REFERENCES `prestadores` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=257 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `poliza_documentos`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `poliza_documentos` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `poliza_id` int(11) NOT NULL,
  `tipo_documento` enum('dni_frente','dni_dorso','recibo_sueldo','certificado_afip','otros','poliza_firmada','auditoria_medica','documento_identidad_adicional','comprobante_ingresos','autorizacion_debito','documento_adicional','codem','formulario_f152','formulario_f184','constancia_inscripcion','comprobante_pago_cuota','estudios_medicos') NOT NULL,
  `integrante_index` int(11) DEFAULT NULL COMMENT 'NULL para titular, número para integrantes',
  `nombre_original` varchar(255) NOT NULL,
  `nombre_archivo` varchar(255) NOT NULL,
  `ruta_archivo` varchar(500) NOT NULL,
  `tipo_mime` varchar(100) NOT NULL,
  `tamaño_bytes` int(11) NOT NULL,
  `fecha_subida` timestamp NULL DEFAULT current_timestamp(),
  `subido_por` int(11) NOT NULL COMMENT 'ID del vendedor que subió el archivo',
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `public_hash` varchar(32) NOT NULL,
  `actualizado_por` int(11) DEFAULT NULL,
  `observaciones` text DEFAULT NULL,
  `uploaded_by` int(11) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `ux_poliza_documentos_public_hash` (`public_hash`),
  KEY `idx_poliza` (`poliza_id`),
  KEY `idx_tipo` (`tipo_documento`),
  KEY `idx_integrante` (`poliza_id`,`integrante_index`),
  KEY `fk_poliza_documentos_user` (`subido_por`),
  KEY `idx_actualizado_por` (`actualizado_por`),
  KEY `idx_uploaded_by` (`uploaded_by`),
  CONSTRAINT `fk_poliza_documentos_poliza` FOREIGN KEY (`poliza_id`) REFERENCES `polizas` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_poliza_documentos_user` FOREIGN KEY (`subido_por`) REFERENCES `users` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=199 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `poliza_documentos_historial`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `poliza_documentos_historial` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `documento_id` int(11) NOT NULL,
  `accion` enum('creado','actualizado','eliminado') NOT NULL,
  `motivo` text DEFAULT NULL,
  `usuario_id` int(11) NOT NULL,
  `archivo_anterior` varchar(255) DEFAULT NULL,
  `archivo_nuevo` varchar(255) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_documento_id` (`documento_id`),
  KEY `idx_usuario_id` (`usuario_id`),
  KEY `idx_created_at` (`created_at`),
  CONSTRAINT `poliza_documentos_historial_ibfk_1` FOREIGN KEY (`documento_id`) REFERENCES `poliza_documentos` (`id`) ON DELETE CASCADE,
  CONSTRAINT `poliza_documentos_historial_ibfk_2` FOREIGN KEY (`usuario_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `poliza_envios`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `poliza_envios` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `poliza_id` int(11) NOT NULL,
  `telefono` varchar(20) DEFAULT NULL,
  `email` varchar(255) DEFAULT NULL,
  `tipo` enum('whatsapp','email') NOT NULL,
  `estado` enum('enviado','error','pendiente') NOT NULL,
  `asunto` varchar(255) DEFAULT NULL,
  `mensaje` text DEFAULT NULL,
  `message_id` varchar(255) DEFAULT NULL,
  `error_message` text DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_poliza_envios_poliza_id` (`poliza_id`),
  KEY `idx_poliza_envios_tipo` (`tipo`),
  KEY `idx_poliza_envios_estado` (`estado`),
  KEY `idx_poliza_envios_created_at` (`created_at`),
  CONSTRAINT `poliza_envios_ibfk_1` FOREIGN KEY (`poliza_id`) REFERENCES `polizas` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `poliza_estados_historial`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `poliza_estados_historial` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `poliza_id` int(11) NOT NULL,
  `estado_anterior` varchar(50) DEFAULT NULL,
  `estado_nuevo` varchar(50) NOT NULL,
  `motivo` text DEFAULT NULL,
  `changed_by` int(11) DEFAULT NULL,
  `created_at` datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_poliza_fecha` (`poliza_id`,`created_at`),
  KEY `idx_estado` (`estado_nuevo`),
  KEY `idx_changed_by` (`changed_by`),
  CONSTRAINT `poliza_estados_historial_ibfk_1` FOREIGN KEY (`poliza_id`) REFERENCES `polizas` (`id`) ON DELETE CASCADE,
  CONSTRAINT `poliza_estados_historial_ibfk_2` FOREIGN KEY (`changed_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=52 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `poliza_hashes`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `poliza_hashes` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `poliza_id` int(11) NOT NULL,
  `hash` varchar(255) NOT NULL,
  `expires_at` datetime NOT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `used_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `hash` (`hash`),
  KEY `idx_poliza_hashes_hash` (`hash`),
  KEY `idx_poliza_hashes_poliza_id` (`poliza_id`),
  KEY `idx_poliza_hashes_expires_at` (`expires_at`),
  CONSTRAINT `poliza_hashes_ibfk_1` FOREIGN KEY (`poliza_id`) REFERENCES `polizas` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `poliza_historial`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `poliza_historial` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `poliza_id` int(11) NOT NULL,
  `estado_anterior` varchar(20) DEFAULT NULL,
  `estado_nuevo` varchar(20) NOT NULL,
  `motivo` text DEFAULT NULL,
  `usuario_id` int(11) DEFAULT NULL,
  `created_at` datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_poliza_id` (`poliza_id`),
  KEY `idx_created_at` (`created_at`),
  KEY `idx_usuario_id` (`usuario_id`),
  CONSTRAINT `fk_poliza_historial_poliza` FOREIGN KEY (`poliza_id`) REFERENCES `polizas` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_poliza_historial_usuario` FOREIGN KEY (`usuario_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `polizas`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `polizas` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `prospecto_id` int(11) NOT NULL,
  `cotizacion_id` int(11) NOT NULL,
  `numero_poliza` varchar(50) NOT NULL,
  `numero_poliza_oficial` varchar(255) DEFAULT NULL,
  `pdf_hash` varchar(32) DEFAULT NULL,
  `estado` varchar(50) DEFAULT 'borrador',
  `requiere_auditoria_medica` tinyint(1) DEFAULT 0 COMMENT 'Indica si la póliza requiere auditoría médica por declaraciones de salud',
  `estado_anterior` varchar(50) DEFAULT NULL,
  `fecha_cambio_estado` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `motivo_cambio_estado` text DEFAULT NULL,
  `revisado_por` int(11) DEFAULT NULL,
  `fecha_revision` datetime DEFAULT NULL,
  `datos_personales` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`datos_personales`)),
  `integrantes` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`integrantes`)),
  `documentos_titular` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`documentos_titular`)),
  `documentos_integrantes` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`documentos_integrantes`)),
  `referencias` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`referencias`)),
  `declaracion_salud` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`declaracion_salud`)),
  `cobertura_anterior` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`cobertura_anterior`)),
  `datos_adicionales` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`datos_adicionales`)),
  `terminos_aceptados` tinyint(1) DEFAULT 0,
  `fecha_aceptacion_terminos` datetime DEFAULT NULL,
  `created_at` datetime DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `created_by` int(11) DEFAULT NULL,
  `observaciones` varchar(500) DEFAULT NULL COMMENT 'Observaciones o comentarios adicionales sobre la póliza',
  `fecha_finalizacion` timestamp NULL DEFAULT NULL,
  `deleted_at` timestamp NULL DEFAULT NULL,
  `deleted_by` int(11) DEFAULT NULL,
  `motivo_eliminacion` text DEFAULT NULL,
  `restored_at` timestamp NULL DEFAULT NULL,
  `restored_by` int(11) DEFAULT NULL,
  `informacion_afiliado` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`informacion_afiliado`)),
  `informacion_facturacion` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`informacion_facturacion`)),
  `solicitud_afiliacion` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`solicitud_afiliacion`)),
  `datos_comerciales` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`datos_comerciales`)),
  `hash_seguro` varchar(64) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_numero_poliza` (`numero_poliza`),
  UNIQUE KEY `hash_seguro` (`hash_seguro`),
  UNIQUE KEY `pdf_hash` (`pdf_hash`),
  KEY `idx_prospecto_id` (`prospecto_id`),
  KEY `idx_cotizacion_id` (`cotizacion_id`),
  KEY `idx_estado` (`estado`),
  KEY `idx_created_at` (`created_at`),
  KEY `idx_created_by` (`created_by`),
  KEY `idx_polizas_temporal` (`created_at`),
  KEY `idx_estado_fecha` (`estado`,`fecha_cambio_estado`),
  KEY `idx_revisado_por` (`revisado_por`),
  KEY `idx_deleted_at` (`deleted_at`),
  KEY `idx_deleted_by` (`deleted_by`),
  KEY `fk_polizas_restored_by` (`restored_by`),
  KEY `idx_numero_poliza_oficial` (`numero_poliza_oficial`),
  CONSTRAINT `fk_polizas_cotizacion` FOREIGN KEY (`cotizacion_id`) REFERENCES `cotizaciones` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_polizas_deleted_by` FOREIGN KEY (`deleted_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_polizas_prospecto` FOREIGN KEY (`prospecto_id`) REFERENCES `prospectos` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_polizas_restored_by` FOREIGN KEY (`restored_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_polizas_revisor` FOREIGN KEY (`revisado_por`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_polizas_user` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=57 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `polizas_borrador`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `polizas_borrador` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `cliente_id` int(11) NOT NULL,
  `cotizacion_id` int(11) DEFAULT NULL COMMENT 'Última cotización usada; puede no existir más si se recotizó',
  `datos` longtext NOT NULL COMMENT 'JSON: version, step, datosPersonales, integrantes (sin archivos), salud, terminosAceptados',
  `progreso` tinyint(3) unsigned NOT NULL DEFAULT 0 COMMENT 'Porcentaje completado 0-100 (calculado en el front)',
  `progreso_detalle` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`progreso_detalle`)),
  `paso` tinyint(3) unsigned DEFAULT NULL,
  `created_at` datetime DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_polizas_borrador_cliente` (`cliente_id`),
  KEY `idx_polizas_borrador_updated` (`updated_at`),
  KEY `idx_polizas_borrador_progreso` (`progreso`),
  CONSTRAINT `fk_polizas_borrador_cliente` FOREIGN KEY (`cliente_id`) REFERENCES `clientes` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=724 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Borrador del formulario de póliza de autogestión (uno por cliente)';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `polizas_borrador_documentos`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `polizas_borrador_documentos` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `borrador_id` int(11) NOT NULL,
  `slot` varchar(100) NOT NULL COMMENT 'titular:dni_frente | titular:dni_dorso | titular:recibo_sueldo | int:<integranteId>:<dni_frente|dni_dorso|recibo_sueldo>',
  `nombre_original` varchar(255) NOT NULL,
  `nombre_archivo` varchar(255) NOT NULL,
  `ruta_archivo` varchar(500) NOT NULL,
  `tipo_mime` varchar(100) NOT NULL,
  `tamano_bytes` int(11) NOT NULL,
  `created_at` datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_polizas_borrador_documentos_slot` (`borrador_id`,`slot`),
  CONSTRAINT `fk_polizas_borrador_documentos_borrador` FOREIGN KEY (`borrador_id`) REFERENCES `polizas_borrador` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=51 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Archivos (DNI, recibo, constancia) de un borrador de póliza; un archivo por slot';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `polizas_vafirma_envios`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `polizas_vafirma_envios` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `poliza_id` int(11) NOT NULL,
  `doc_uuid` varchar(255) NOT NULL,
  `doc_origin_id` varchar(100) DEFAULT NULL COMMENT 'ID de origen enviado a VaFirma (COBER360-POLIZA-{id})',
  `estado_firma` varchar(50) DEFAULT 'pending' COMMENT 'pending, signed, rejected, expired',
  `email_firmante` varchar(255) NOT NULL,
  `telefono_firmante` varchar(50) DEFAULT NULL,
  `requiere_biometria` tinyint(1) DEFAULT 1,
  `tipo_firma` varchar(50) DEFAULT 'Simple' COMMENT 'Simple, Advanced, Biometric',
  `enviado_en` timestamp NULL DEFAULT NULL,
  `actualizado_en` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `firmado_en` timestamp NULL DEFAULT NULL,
  `usuario_id` int(11) DEFAULT NULL,
  `intentos` int(11) DEFAULT 1,
  `notas` text DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `poliza_id` (`poliza_id`),
  UNIQUE KEY `doc_uuid` (`doc_uuid`),
  KEY `idx_poliza_id` (`poliza_id`),
  KEY `idx_doc_uuid` (`doc_uuid`),
  KEY `idx_estado_firma` (`estado_firma`),
  KEY `idx_enviado_en` (`enviado_en`),
  KEY `usuario_id` (`usuario_id`),
  KEY `idx_doc_origin_id` (`doc_origin_id`),
  CONSTRAINT `polizas_vafirma_envios_ibfk_1` FOREIGN KEY (`poliza_id`) REFERENCES `polizas` (`id`) ON DELETE CASCADE,
  CONSTRAINT `polizas_vafirma_envios_ibfk_2` FOREIGN KEY (`usuario_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=38 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `preferencias_entrega_cotizacion`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `preferencias_entrega_cotizacion` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `prospecto_id` int(11) NOT NULL,
  `canal` enum('email','llamada','whatsapp') NOT NULL DEFAULT 'email',
  `numero_contacto` varchar(20) DEFAULT NULL,
  `correo` varchar(100) DEFAULT NULL,
  `fecha_registro` datetime DEFAULT current_timestamp(),
  `estado` enum('pendiente','enviado','completado') DEFAULT 'pendiente',
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_prospecto_preferencia` (`prospecto_id`),
  KEY `idx_canal` (`canal`),
  KEY `idx_estado` (`estado`),
  KEY `idx_fecha_registro` (`fecha_registro`),
  CONSTRAINT `preferencias_entrega_cotizacion_ibfk_1` FOREIGN KEY (`prospecto_id`) REFERENCES `prospectos` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=104 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `prestadores`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `prestadores` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `nombre` varchar(100) NOT NULL,
  `especialidad` varchar(100) DEFAULT NULL,
  `telefono` varchar(20) DEFAULT NULL,
  `email` varchar(100) DEFAULT NULL,
  `direccion` text DEFAULT NULL,
  `localidad` varchar(100) DEFAULT NULL,
  `provincia` varchar(50) DEFAULT NULL,
  `codigo_postal` varchar(10) DEFAULT NULL,
  `matricula` varchar(50) DEFAULT NULL,
  `tipo_prestador` enum('medico','clinica','laboratorio','farmacia','otro') DEFAULT 'medico',
  `estado` tinyint(1) DEFAULT 1 COMMENT '1=Activo, 0=Inactivo',
  `observaciones` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `created_by` int(11) DEFAULT NULL,
  `updated_by` int(11) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_tipo_prestador` (`tipo_prestador`),
  KEY `idx_estado` (`estado`),
  KEY `idx_localidad` (`localidad`),
  KEY `created_by` (`created_by`),
  KEY `updated_by` (`updated_by`),
  CONSTRAINT `prestadores_created_by_fk` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `prestadores_updated_by_fk` FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=55 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `promociones`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `promociones` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `nombre` varchar(255) NOT NULL,
  `descripcion` text DEFAULT NULL,
  `descuento_porcentaje` decimal(5,2) NOT NULL,
  `tipo` enum('descuento','incremento') NOT NULL DEFAULT 'descuento',
  `medios_pago` set('efectivo','transferencia','debito_cbu','debito_tarjeta') DEFAULT NULL,
  `activa` tinyint(1) DEFAULT 1,
  `fecha_creacion` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `prospectos`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `prospectos` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` int(10) unsigned DEFAULT NULL,
  `nombre` varchar(100) NOT NULL,
  `apellido` varchar(100) NOT NULL,
  `dni` varchar(20) DEFAULT NULL,
  `edad` int(11) DEFAULT NULL,
  `grupo_familiar` int(11) DEFAULT NULL,
  `numero_contacto` varchar(20) DEFAULT NULL,
  `correo` varchar(100) DEFAULT NULL,
  `localidad` varchar(100) DEFAULT NULL,
  `fecha_registro` date DEFAULT (curdate()),
  `fecha_hora_registro` datetime DEFAULT current_timestamp(),
  `origen` varchar(50) DEFAULT 'Formulario Web' COMMENT 'Origen del prospecto: Formulario Web, WhatsApp, Importación, Manual, etc.',
  `estado` enum('Lead','1º Contacto','Calificado Cotización','Calificado Póliza','Calificado Pago','Venta','Fuera de zona','Fuera de edad','Preexistencia','Reafiliación','No contesta','prueba interna','Ya es socio','Busca otra Cobertura','Teléfono erróneo','No le interesa (económico)','No le interesa cartilla','Dato repetido','WhatsApp enviado','Llamada telefónica','Conversación iniciada por WhatsApp','Promoción aplicada','Póliza iniciada','Póliza generada','Póliza enviada a supervisor','Póliza pendiente a firma','Póliza firmada','No busca cobertura médica') DEFAULT NULL,
  `es_reciclado` tinyint(1) DEFAULT 0,
  `comentario` text DEFAULT NULL,
  `tipo_afiliacion_id` int(11) DEFAULT NULL,
  `sueldo_bruto` decimal(10,2) DEFAULT NULL,
  `categoria_monotributo` varchar(20) DEFAULT NULL,
  `whatsapp_opt_in` tinyint(1) DEFAULT 0 COMMENT 'Indica si el cliente ha dado consentimiento para recibir mensajes de WhatsApp',
  `whatsapp_opt_in_fecha` datetime DEFAULT NULL COMMENT 'Fecha y hora en que se otorgó el consentimiento de WhatsApp',
  `gecros_estado` varchar(50) DEFAULT NULL COMMENT 'Estado de cobertura en Gecros',
  `gecros_consultado_at` datetime DEFAULT NULL COMMENT 'Última fecha de consulta a Gecros',
  `veces_reciclado` int(11) NOT NULL DEFAULT 0 COMMENT 'Cantidad de veces que este contacto fue reingresado automáticamente por duplicado sin evolución',
  PRIMARY KEY (`id`),
  KEY `fk_tipo_afiliacion` (`tipo_afiliacion_id`),
  KEY `idx_user_id` (`user_id`),
  KEY `idx_prospectos_whatsapp_opt_in` (`whatsapp_opt_in`,`whatsapp_opt_in_fecha`),
  KEY `idx_origen` (`origen`),
  KEY `idx_dni` (`dni`)
) ENGINE=InnoDB AUTO_INCREMENT=2651 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `prospectos_promociones`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `prospectos_promociones` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `prospecto_id` int(11) NOT NULL,
  `promocion_id` int(11) NOT NULL,
  `fecha_aplicacion` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `promocion_id` (`promocion_id`),
  KEY `prospectos_promociones_ibfk_1` (`prospecto_id`),
  CONSTRAINT `prospectos_promociones_ibfk_1` FOREIGN KEY (`prospecto_id`) REFERENCES `prospectos` (`id`) ON DELETE CASCADE,
  CONSTRAINT `prospectos_promociones_ibfk_2` FOREIGN KEY (`promocion_id`) REFERENCES `promociones` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=53 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `provincias`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `provincias` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `nombre` varchar(100) NOT NULL,
  `codigo` varchar(10) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `codigo` (`codigo`)
) ENGINE=InnoDB AUTO_INCREMENT=24 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `reasignacion_auditoria`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `reasignacion_auditoria` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `id_prospecto` int(11) NOT NULL,
  `id_vendedor_anterior` int(11) DEFAULT NULL,
  `id_vendedor_nuevo` int(11) NOT NULL,
  `motivo` varchar(255) DEFAULT NULL,
  `fecha_reasignacion` datetime DEFAULT current_timestamp(),
  `razon_automatica` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_prospecto` (`id_prospecto`),
  KEY `idx_vendedor_anterior` (`id_vendedor_anterior`),
  KEY `idx_vendedor_nuevo` (`id_vendedor_nuevo`),
  KEY `idx_fecha` (`fecha_reasignacion`),
  KEY `idx_fecha_prospecto` (`fecha_reasignacion`,`id_prospecto`),
  CONSTRAINT `reasignacion_auditoria_ibfk_1` FOREIGN KEY (`id_prospecto`) REFERENCES `prospectos` (`id`) ON DELETE CASCADE,
  CONSTRAINT `reasignacion_auditoria_ibfk_2` FOREIGN KEY (`id_vendedor_anterior`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `reasignacion_auditoria_ibfk_3` FOREIGN KEY (`id_vendedor_nuevo`) REFERENCES `users` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=478 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `recontacto_conversaciones`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `recontacto_conversaciones` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `prospecto_id` int(11) NOT NULL,
  `telefono` varchar(20) NOT NULL,
  `usuario_id` int(11) DEFAULT NULL COMMENT 'Usuario de BackOffice que disparó el recontacto',
  `estado` enum('esperando_respuesta','abierta','cerrada') NOT NULL DEFAULT 'esperando_respuesta',
  `ultima_actividad` timestamp NULL DEFAULT current_timestamp(),
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_recontacto_prospecto` (`prospecto_id`),
  KEY `idx_recontacto_telefono` (`telefono`),
  KEY `idx_recontacto_estado` (`estado`),
  KEY `usuario_id` (`usuario_id`),
  CONSTRAINT `recontacto_conversaciones_ibfk_1` FOREIGN KEY (`prospecto_id`) REFERENCES `prospectos` (`id`) ON DELETE CASCADE,
  CONSTRAINT `recontacto_conversaciones_ibfk_2` FOREIGN KEY (`usuario_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `recontacto_mensajes`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `recontacto_mensajes` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `conversacion_id` int(11) NOT NULL,
  `mensaje` text NOT NULL,
  `direccion` enum('saliente','entrante') NOT NULL,
  `origen` enum('recontacto','backoffice','prospecto') NOT NULL COMMENT 'recontacto = template inicial; backoffice = respuesta humana; prospecto = entrante',
  `usuario_id` int(11) DEFAULT NULL COMMENT 'Usuario de BackOffice que escribió el mensaje (sólo origen=backoffice)',
  `twilio_message_sid` varchar(100) DEFAULT NULL,
  `estado_entrega` enum('pendiente','enviado','entregado','leido','fallido') NOT NULL DEFAULT 'pendiente',
  `error_detalle` varchar(255) DEFAULT NULL,
  `archivo_url` varchar(500) DEFAULT NULL,
  `archivo_tipo` varchar(100) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_recontacto_msj_conversacion` (`conversacion_id`),
  KEY `idx_recontacto_msj_twilio_sid` (`twilio_message_sid`),
  KEY `idx_recontacto_msj_created_at` (`created_at`),
  KEY `usuario_id` (`usuario_id`),
  CONSTRAINT `recontacto_mensajes_ibfk_1` FOREIGN KEY (`conversacion_id`) REFERENCES `recontacto_conversaciones` (`id`) ON DELETE CASCADE,
  CONSTRAINT `recontacto_mensajes_ibfk_2` FOREIGN KEY (`usuario_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `refresh_tokens`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `refresh_tokens` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `token` varchar(500) NOT NULL,
  `expires_at` datetime NOT NULL,
  `revoked` tinyint(1) DEFAULT 0,
  `revoked_at` datetime DEFAULT NULL,
  `created_at` datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `token` (`token`),
  KEY `idx_token` (`token`),
  KEY `idx_user_id` (`user_id`),
  KEY `idx_expires_at` (`expires_at`),
  CONSTRAINT `refresh_tokens_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `stg_medicals_precios_20260527`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `stg_medicals_precios_20260527` (
  `plan_nombre` varchar(16) NOT NULL,
  `categoria_nombre` varchar(16) NOT NULL,
  `tipo_familia_nombre` varchar(32) NOT NULL,
  `precio` decimal(12,2) NOT NULL,
  PRIMARY KEY (`plan_nombre`,`categoria_nombre`,`tipo_familia_nombre`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tipo_familia`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `tipo_familia` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `nombre` varchar(50) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `nombre` (`nombre`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tipos_afiliacion`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `tipos_afiliacion` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `nombre` varchar(50) NOT NULL,
  `etiqueta` varchar(100) NOT NULL,
  `requiere_sueldo` tinyint(1) DEFAULT 0,
  `requiere_categoria` tinyint(1) DEFAULT 0,
  `categorias` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`categorias`)),
  `rango_sueldo_min` decimal(10,2) DEFAULT NULL,
  `rango_sueldo_max` decimal(10,2) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `nombre` (`nombre`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `token_blacklist`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `token_blacklist` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `token` varchar(500) NOT NULL,
  `token_hash` varchar(64) DEFAULT NULL,
  `user_id` int(11) DEFAULT NULL,
  `expires_at` datetime DEFAULT NULL,
  `reason` varchar(100) DEFAULT 'logout',
  `created_at` datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `user_id` (`user_id`),
  KEY `idx_token` (`token`),
  KEY `idx_created_at` (`created_at`),
  KEY `idx_token_hash` (`token_hash`),
  KEY `idx_expires_at` (`expires_at`),
  CONSTRAINT `token_blacklist_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=17 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `user_fcm_tokens`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `user_fcm_tokens` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL COMMENT 'ID del usuario propietario del token',
  `token` varchar(512) NOT NULL COMMENT 'Token FCM del dispositivo',
  `device` varchar(255) DEFAULT NULL COMMENT 'Información del dispositivo',
  `platform` varchar(50) DEFAULT NULL COMMENT 'Plataforma: web, android, ios',
  `app_version` varchar(50) DEFAULT NULL COMMENT 'Versión de la aplicación',
  `is_revoked` tinyint(1) NOT NULL DEFAULT 0 COMMENT '0=activo, 1=revocado',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp() COMMENT 'Fecha de creación del token',
  `last_seen` timestamp NULL DEFAULT NULL COMMENT 'Última vez que se usó el token',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_token` (`token`),
  KEY `idx_user_id` (`user_id`),
  KEY `idx_is_revoked` (`is_revoked`),
  KEY `idx_user_id_revoked` (`user_id`,`is_revoked`),
  KEY `idx_last_seen` (`last_seen`),
  CONSTRAINT `fk_user_fcm_tokens_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=548 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='Tokens FCM para notificaciones push por usuario';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `user_sessions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `user_sessions` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `login_time` datetime NOT NULL,
  `logout_time` datetime DEFAULT NULL,
  `session_time` int(11) DEFAULT NULL,
  `ip` varchar(45) DEFAULT NULL,
  `user_agent` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `user_id` (`user_id`),
  CONSTRAINT `user_sessions_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=694 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `users` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `first_name` varchar(50) NOT NULL,
  `last_name` varchar(50) NOT NULL,
  `email` varchar(100) NOT NULL,
  `phone_number` varchar(20) DEFAULT NULL,
  `password` varchar(255) NOT NULL,
  `password_updated_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `role` int(11) DEFAULT 1,
  `categoria_id` int(11) DEFAULT NULL,
  `verified` tinyint(1) DEFAULT 0,
  `verification_token` varchar(255) DEFAULT NULL,
  `verification_expires` datetime DEFAULT NULL,
  `last_login` timestamp NULL DEFAULT NULL,
  `last_activity` timestamp NULL DEFAULT NULL,
  `is_logged_out` tinyint(1) DEFAULT 0,
  `session_time` int(11) DEFAULT 0,
  `failed_attempts` int(11) DEFAULT 0,
  `lock_until` datetime DEFAULT NULL,
  `language` enum('es','en','fr','de') DEFAULT 'es',
  `timezone` varchar(50) DEFAULT 'America/Argentina/Buenos_Aires',
  `theme` enum('light','dark') DEFAULT 'light',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `created_by` int(11) DEFAULT NULL,
  `updated_by` int(11) DEFAULT NULL,
  `is_enabled` tinyint(1) DEFAULT 0,
  `refresh_token` text DEFAULT NULL,
  `refresh_token_expires` datetime DEFAULT NULL,
  `registration_ip` varchar(45) DEFAULT NULL COMMENT 'IP de registro',
  `registration_user_agent` text DEFAULT NULL COMMENT 'User Agent del registro',
  `device_fingerprint` varchar(64) DEFAULT NULL COMMENT 'Fingerprint del dispositivo de registro',
  `last_ip` varchar(45) DEFAULT NULL COMMENT 'Última IP de login',
  `last_user_agent` text DEFAULT NULL COMMENT 'Último User Agent',
  `password_changed_at` datetime DEFAULT NULL COMMENT 'Última fecha de cambio de contraseña',
  `security_notifications` tinyint(1) DEFAULT 1 COMMENT 'Si recibir notificaciones de seguridad',
  `two_factor_enabled` tinyint(1) DEFAULT 0 COMMENT 'Si tiene 2FA habilitado',
  `two_factor_secret` varchar(32) DEFAULT NULL COMMENT 'Secret para 2FA (para futuro uso)',
  `supervisor_id` int(11) DEFAULT NULL COMMENT 'ID del supervisor que supervisa este vendedor',
  PRIMARY KEY (`id`),
  UNIQUE KEY `email` (`email`),
  UNIQUE KEY `unique_email` (`email`),
  UNIQUE KEY `phone_number` (`phone_number`),
  KEY `created_by` (`created_by`),
  KEY `updated_by` (`updated_by`),
  KEY `fk_categoria_config` (`categoria_id`),
  KEY `idx_users_registration_ip` (`registration_ip`),
  KEY `idx_users_device_fingerprint` (`device_fingerprint`),
  KEY `idx_users_last_ip` (`last_ip`),
  KEY `idx_users_security` (`is_enabled`,`verified`,`lock_until`),
  KEY `fk_supervisor` (`supervisor_id`),
  KEY `idx_users_last_login_enabled` (`last_login` DESC,`is_enabled`),
  KEY `idx_users_activity_composite` (`is_enabled`,`role`,`last_login` DESC),
  KEY `idx_users_role_enabled` (`role`,`is_enabled`),
  KEY `idx_users_dates` (`created_at` DESC,`updated_at` DESC),
  KEY `idx_last_activity` (`last_activity`),
  KEY `idx_is_logged_out` (`is_logged_out`),
  CONSTRAINT `fk_categoria_config` FOREIGN KEY (`categoria_id`) REFERENCES `categorias_config` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_supervisor` FOREIGN KEY (`supervisor_id`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `users_ibfk_1` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `users_ibfk_2` FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=202 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `vendedor_round_robin_order`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `vendedor_round_robin_order` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `categoria_id` int(11) NOT NULL,
  `vendedor_id` int(11) NOT NULL,
  `orden_rotacion` bigint(20) DEFAULT 0,
  `fecha_ultima_asignacion` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_categoria_vendedor` (`categoria_id`,`vendedor_id`),
  KEY `vendedor_id` (`vendedor_id`),
  KEY `idx_categoria_orden` (`categoria_id`,`orden_rotacion`),
  CONSTRAINT `vendedor_round_robin_order_ibfk_1` FOREIGN KEY (`categoria_id`) REFERENCES `categorias_config` (`id`),
  CONSTRAINT `vendedor_round_robin_order_ibfk_2` FOREIGN KEY (`vendedor_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `vista_conversaciones_completas`;
/*!50001 DROP VIEW IF EXISTS `vista_conversaciones_completas`*/;
SET @saved_cs_client     = @@character_set_client;
SET character_set_client = utf8;
/*!50001 CREATE VIEW `vista_conversaciones_completas` AS SELECT
 1 AS `id`,
  1 AS `numero_conversacion`,
  1 AS `telefono`,
  1 AS `vendedor_id`,
  1 AS `prospecto_id`,
  1 AS `poliza_id`,
  1 AS `estado`,
  1 AS `tipo_origen`,
  1 AS `ultima_actividad`,
  1 AS `created_at`,
  1 AS `vendedor_nombre`,
  1 AS `vendedor_apellido`,
  1 AS `prospecto_nombre`,
  1 AS `prospecto_apellido`,
  1 AS `prospecto_email`,
  1 AS `numero_poliza`,
  1 AS `plan_nombre`,
  1 AS `ultimo_mensaje`,
  1 AS `mensajes_no_leidos` */;
SET character_set_client = @saved_cs_client;
DROP TABLE IF EXISTS `vista_cupones_pago`;
/*!50001 DROP VIEW IF EXISTS `vista_cupones_pago`*/;
SET @saved_cs_client     = @@character_set_client;
SET character_set_client = utf8;
/*!50001 CREATE VIEW `vista_cupones_pago` AS SELECT
 1 AS `id`,
  1 AS `cotizacion_id`,
  1 AS `prospecto_id`,
  1 AS `preferencia_id`,
  1 AS `payment_id`,
  1 AS `checkout_url`,
  1 AS `external_reference`,
  1 AS `total`,
  1 AS `fecha_vencimiento`,
  1 AS `estado`,
  1 AS `estado_pago`,
  1 AS `primer_envio_whatsapp`,
  1 AS `ultimo_envio_whatsapp`,
  1 AS `contador_envios`,
  1 AS `fecha_pago`,
  1 AS `metadatos`,
  1 AS `fecha_creacion`,
  1 AS `fecha_actualizacion`,
  1 AS `prospecto_nombre`,
  1 AS `prospecto_apellido`,
  1 AS `prospecto_email`,
  1 AS `prospecto_telefono`,
  1 AS `plan_id`,
  1 AS `plan_nombre`,
  1 AS `cotizacion_total`,
  1 AS `estado_actual` */;
SET character_set_client = @saved_cs_client;
/*!50001 DROP VIEW IF EXISTS `vista_conversaciones_completas`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb3 */;
/*!50001 SET character_set_results     = utf8mb3 */;
/*!50001 SET collation_connection      = utf8mb3_general_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY DEFINER */
/*!50001 VIEW `vista_conversaciones_completas` AS select `c`.`id` AS `id`,`c`.`numero_conversacion` AS `numero_conversacion`,`c`.`telefono` AS `telefono`,`c`.`vendedor_id` AS `vendedor_id`,`c`.`prospecto_id` AS `prospecto_id`,`c`.`poliza_id` AS `poliza_id`,`c`.`estado` AS `estado`,`c`.`tipo_origen` AS `tipo_origen`,`c`.`ultima_actividad` AS `ultima_actividad`,`c`.`created_at` AS `created_at`,coalesce(`u`.`first_name`,`a_u`.`first_name`) AS `vendedor_nombre`,coalesce(`u`.`last_name`,`a_u`.`last_name`) AS `vendedor_apellido`,`p`.`nombre` AS `prospecto_nombre`,`p`.`apellido` AS `prospecto_apellido`,`p`.`correo` AS `prospecto_email`,`pol`.`numero_poliza` AS `numero_poliza`,`pl`.`nombre` AS `plan_nombre`,(select `cm`.`mensaje` from `chat_mensajes` `cm` where `cm`.`conversacion_id` = `c`.`id` order by `cm`.`created_at` desc limit 1) AS `ultimo_mensaje`,(select count(0) from `chat_mensajes` `cm` where `cm`.`conversacion_id` = `c`.`id` and `cm`.`origen` = 'cliente' and `cm`.`estado_entrega` <> 'leido') AS `mensajes_no_leidos` from (((((((`chat_conversaciones_whatsapp` `c` left join `users` `u` on(`c`.`vendedor_id` = `u`.`id`)) left join `prospectos` `p` on(`c`.`prospecto_id` = `p`.`id`)) left join `asignaciones` `a` on(`p`.`id` = `a`.`id_prospecto`)) left join `users` `a_u` on(`a`.`id_vendedor` = `a_u`.`id`)) left join `polizas` `pol` on(`c`.`poliza_id` = `pol`.`id`)) left join `cotizaciones` `cot` on(`pol`.`cotizacion_id` = `cot`.`id`)) left join `planes` `pl` on(`cot`.`plan_id` = `pl`.`id`)) */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;
/*!50001 DROP VIEW IF EXISTS `vista_cupones_pago`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb3 */;
/*!50001 SET character_set_results     = utf8mb3 */;
/*!50001 SET collation_connection      = utf8mb3_general_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY DEFINER */
/*!50001 VIEW `vista_cupones_pago` AS select `cp`.`id` AS `id`,`cp`.`cotizacion_id` AS `cotizacion_id`,`cp`.`prospecto_id` AS `prospecto_id`,`cp`.`preferencia_id` AS `preferencia_id`,`cp`.`payment_id` AS `payment_id`,`cp`.`checkout_url` AS `checkout_url`,`cp`.`external_reference` AS `external_reference`,`cp`.`total` AS `total`,`cp`.`fecha_vencimiento` AS `fecha_vencimiento`,`cp`.`estado` AS `estado`,`cp`.`estado_pago` AS `estado_pago`,`cp`.`primer_envio_whatsapp` AS `primer_envio_whatsapp`,`cp`.`ultimo_envio_whatsapp` AS `ultimo_envio_whatsapp`,`cp`.`contador_envios` AS `contador_envios`,`cp`.`fecha_pago` AS `fecha_pago`,`cp`.`metadatos` AS `metadatos`,`cp`.`fecha_creacion` AS `fecha_creacion`,`cp`.`fecha_actualizacion` AS `fecha_actualizacion`,`p`.`nombre` AS `prospecto_nombre`,`p`.`apellido` AS `prospecto_apellido`,`p`.`correo` AS `prospecto_email`,`p`.`numero_contacto` AS `prospecto_telefono`,`c`.`plan_id` AS `plan_id`,`pl`.`nombre` AS `plan_nombre`,`c`.`total_final` AS `cotizacion_total`,case when `cp`.`fecha_vencimiento` < current_timestamp() and `cp`.`estado` = 'activo' then 'expirado' else `cp`.`estado` end AS `estado_actual` from (((`cupones_pago` `cp` join `prospectos` `p` on(`cp`.`prospecto_id` = `p`.`id`)) join `cotizaciones` `c` on(`cp`.`cotizacion_id` = `c`.`id`)) left join `planes` `pl` on(`c`.`plan_id` = `pl`.`id`)) */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

