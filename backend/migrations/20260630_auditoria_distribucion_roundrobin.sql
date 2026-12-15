-- 📊 SCRIPT: Implementar Sistema de Auditoría para Distribución Round-Robin
-- Este script agrega la capacidad de auditar todas las asignaciones

-- ✅ PASO 1: Crear tabla de auditoría de asignaciones
CREATE TABLE IF NOT EXISTS auditoria_asignaciones (
  id INT AUTO_INCREMENT PRIMARY KEY,
  asignacion_id INT,
  prospecto_id INT NOT NULL,
  vendedor_anterior_id INT,
  vendedor_nuevo_id INT NOT NULL,
  asignado_por ENUM('sistema', 'vendedor', 'admin', 'supervisor') DEFAULT 'sistema',
  motivo VARCHAR(255),
  categoria_id INT,
  posicion_distribucion INT,
  ronda_distribucion INT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (prospecto_id) REFERENCES prospectos(id),
  FOREIGN KEY (vendedor_nuevo_id) REFERENCES users(id),
  FOREIGN KEY (vendedor_anterior_id) REFERENCES users(id),
  INDEX idx_prospecto (prospecto_id),
  INDEX idx_vendedor_nuevo (vendedor_nuevo_id),
  INDEX idx_vendedor_anterior (vendedor_anterior_id),
  INDEX idx_asignacion_id (asignacion_id),
  INDEX idx_created_at (created_at)
);

-- ✅ PASO 2: Crear tabla de estadísticas de distribución
CREATE TABLE IF NOT EXISTS estadisticas_distribucion (
  id INT AUTO_INCREMENT PRIMARY KEY,
  categoria_id INT NOT NULL,
  ronda_numero INT NOT NULL,
  posicion INT NOT NULL,
  vendedor_id INT NOT NULL,
  prospectos_asignados INT DEFAULT 0,
  prospectos_exitosos INT DEFAULT 0,
  prospectos_fallidos INT DEFAULT 0,
  timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (categoria_id) REFERENCES categorias_config(id),
  FOREIGN KEY (vendedor_id) REFERENCES users(id),
  UNIQUE KEY unique_ronda_posicion (categoria_id, ronda_numero, posicion),
  INDEX idx_categoria (categoria_id),
  INDEX idx_vendedor (vendedor_id),
  INDEX idx_timestamp (timestamp)
);

-- ✅ PASO 3: Crear vista para estado actual del round-robin
CREATE OR REPLACE VIEW v_estado_distribucion AS
SELECT 
  cc.id as categoria_id,
  cc.nombre as categoria_nombre,
  cc.prioridad,
  drr.posicion_en_secuencia,
  drr.contador_ronda as ronda_actual,
  drr.ultimo_vendedor_id,
  u.first_name,
  u.last_name,
  CONCAT(u.first_name, ' ', u.last_name) as ultimo_vendedor_nombre,
  COUNT(DISTINCT a.id_prospecto) as total_asignaciones,
  COUNT(DISTINCT CASE WHEN p.estado = 'Venta' THEN a.id_prospecto END) as ventas,
  ROUND(COUNT(DISTINCT CASE WHEN p.estado = 'Venta' THEN a.id_prospecto END) / 
        COUNT(DISTINCT a.id_prospecto) * 100, 2) as tasa_conversion,
  drr.fecha_ultima_asignacion as ultima_asignacion,
  NOW() as consulta_timestamp
FROM categorias_config cc
LEFT JOIN distribucion_round_robin drr ON cc.id = drr.categoria_id
LEFT JOIN users u ON drr.ultimo_vendedor_id = u.id
LEFT JOIN asignaciones a ON u.id = a.id_vendedor AND drr.categoria_id = u.categoria_id
LEFT JOIN prospectos p ON a.id_prospecto = p.id
WHERE cc.activa = 1
GROUP BY cc.id, drr.posicion_en_secuencia, drr.contador_ronda, drr.ultimo_vendedor_id;

-- ✅ PASO 4: Crear vista para historial de distribuiciones
CREATE OR REPLACE VIEW v_historial_distribucion AS
SELECT 
  aa.id,
  aa.prospecto_id,
  CONCAT(p.nombre, ' ', p.apellido) as prospecto_nombre,
  u_anterior.first_name as vendedor_anterior_nombre,
  u_nuevo.first_name as vendedor_nuevo_nombre,
  aa.motivo,
  aa.asignado_por,
  aa.categoria_id,
  aa.posicion_distribucion,
  aa.ronda_distribucion,
  aa.created_at,
  p.estado as estado_prospecto,
  DATEDIFF(NOW(), aa.created_at) as dias_desde_asignacion
FROM auditoria_asignaciones aa
LEFT JOIN prospectos p ON aa.prospecto_id = p.id
LEFT JOIN users u_anterior ON aa.vendedor_anterior_id = u_anterior.id
LEFT JOIN users u_nuevo ON aa.vendedor_nuevo_id = u_nuevo.id
ORDER BY aa.created_at DESC;

-- ✅ PASO 5: Agregar índices a asignaciones para auditoría
ALTER TABLE asignaciones 
ADD COLUMN IF NOT EXISTS asignado_por ENUM('sistema', 'vendedor', 'admin', 'supervisor') DEFAULT 'sistema',
ADD COLUMN IF NOT EXISTS motivo_asignacion VARCHAR(255),
ADD COLUMN IF NOT EXISTS asignacion_anterior_id INT,
ADD COLUMN IF NOT EXISTS timestamp_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP;

-- ✅ PASO 6: Agregar restricción para auditoría
ALTER TABLE asignaciones 
ADD INDEX idx_asignado_por (asignado_por),
ADD INDEX idx_motivo (motivo_asignacion),
ADD INDEX idx_timestamp_creacion (timestamp_creacion);

-- ✅ PASO 7: Crear procedimiento para registrar auditoría de asignación
DELIMITER $$

CREATE PROCEDURE IF NOT EXISTS sp_registrar_auditoria_asignacion(
  IN p_asignacion_id INT,
  IN p_prospecto_id INT,
  IN p_vendedor_anterior_id INT,
  IN p_vendedor_nuevo_id INT,
  IN p_asignado_por VARCHAR(20),
  IN p_motivo VARCHAR(255),
  IN p_categoria_id INT,
  IN p_posicion INT,
  IN p_ronda INT
)
BEGIN
  INSERT INTO auditoria_asignaciones 
  (asignacion_id, prospecto_id, vendedor_anterior_id, vendedor_nuevo_id, 
   asignado_por, motivo, categoria_id, posicion_distribucion, ronda_distribucion)
  VALUES 
  (p_asignacion_id, p_prospecto_id, p_vendedor_anterior_id, p_vendedor_nuevo_id,
   p_asignado_por, p_motivo, p_categoria_id, p_posicion, p_ronda);
END$$

DELIMITER ;

-- ✅ PASO 8: Insertar datos históricos (si existen asignaciones previas)
INSERT INTO auditoria_asignaciones 
(asignacion_id, prospecto_id, vendedor_nuevo_id, asignado_por, motivo, created_at)
SELECT 
  a.id,
  a.id_prospecto,
  a.id_vendedor,
  'sistema',
  'Asignación histórica (preexistente)',
  COALESCE(a.fecha_estado, NOW())
FROM asignaciones a
WHERE NOT EXISTS (
  SELECT 1 FROM auditoria_asignaciones aa WHERE aa.asignacion_id = a.id
);

-- ✅ Verificación final
SELECT 
  '✅ Auditoría instalada correctamente' as status,
  COUNT(*) as registros_auditados
FROM auditoria_asignaciones;

SELECT 'Vistas disponibles:' as tipo;
SHOW FULL TABLES IN INFORMATION_SCHEMA WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'VIEW';

-- ✅ RESUMEN
/*
Tabla auditoria_asignaciones:    ✓ Creada
Tabla estadisticas_distribucion: ✓ Creada
Vista v_estado_distribucion:     ✓ Creada
Vista v_historial_distribucion:  ✓ Creada
Campos en asignaciones:          ✓ Agregados
Procedimiento sp_*:              ✓ Creado

Ahora puedes consultar:
- SELECT * FROM v_estado_distribucion;
- SELECT * FROM v_historial_distribucion;
- SELECT * FROM auditoria_asignaciones WHERE created_at > DATE_SUB(NOW(), INTERVAL 7 DAY);
*/
