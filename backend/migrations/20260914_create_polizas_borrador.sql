-- Borrador server-side del formulario de póliza de autogestión.
--
-- Antes el autoguardado vivía sólo en el navegador (localStorage + IndexedDB):
-- no cruzaba dispositivos, iOS/modo privado podía perder las fotos y los
-- documentos recién llegaban al servidor al generar la póliza. Ahora el form
-- completo y sus archivos se guardan acá mientras la persona lo completa.
--
-- Un borrador por cliente (no por cotización): recotizar borra y regenera las
-- cotizaciones del prospecto (FormLead.cotizarLead), así que cotizacion_id es
-- sólo "la última con la que se editó" y puede quedar apuntando a una borrada
-- (se valida al leer; sin FK a propósito).
--
-- Al generar la póliza (clientesController.crearPoliza) los documentos se
-- adjuntan a poliza_documentos y el borrador se elimina.

CREATE TABLE IF NOT EXISTS polizas_borrador (
  id INT(11) NOT NULL AUTO_INCREMENT,
  cliente_id INT(11) NOT NULL,
  cotizacion_id INT(11) DEFAULT NULL COMMENT 'Última cotización usada; puede no existir más si se recotizó',
  datos LONGTEXT NOT NULL COMMENT 'JSON: version, step, datosPersonales, integrantes (sin archivos), salud, terminosAceptados',
  progreso TINYINT(3) UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Porcentaje completado 0-100 (calculado en el front)',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_polizas_borrador_cliente (cliente_id),
  CONSTRAINT fk_polizas_borrador_cliente FOREIGN KEY (cliente_id) REFERENCES clientes (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Borrador del formulario de póliza de autogestión (uno por cliente)';

CREATE TABLE IF NOT EXISTS polizas_borrador_documentos (
  id INT(11) NOT NULL AUTO_INCREMENT,
  borrador_id INT(11) NOT NULL,
  slot VARCHAR(100) NOT NULL COMMENT 'titular:dni_frente | titular:dni_dorso | titular:recibo_sueldo | int:<integranteId>:<dni_frente|dni_dorso|recibo_sueldo>',
  nombre_original VARCHAR(255) NOT NULL,
  nombre_archivo VARCHAR(255) NOT NULL,
  ruta_archivo VARCHAR(500) NOT NULL,
  tipo_mime VARCHAR(100) NOT NULL,
  tamano_bytes INT(11) NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_polizas_borrador_documentos_slot (borrador_id, slot),
  CONSTRAINT fk_polizas_borrador_documentos_borrador FOREIGN KEY (borrador_id) REFERENCES polizas_borrador (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Archivos (DNI, recibo, constancia) de un borrador de póliza; un archivo por slot';
