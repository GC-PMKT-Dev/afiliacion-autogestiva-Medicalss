-- Avance del borrador por sección y paso actual del form, para el backoffice
-- (Solicitudes en curso + métrica de avance del dashboard). Lo calcula el form
-- de autogestión (progreso.ts → detalleProgresoPoliza) en cada autoguardado.
ALTER TABLE polizas_borrador
  ADD COLUMN progreso_detalle JSON NULL AFTER progreso,
  ADD COLUMN paso TINYINT UNSIGNED NULL AFTER progreso_detalle,
  ADD INDEX idx_polizas_borrador_updated (updated_at),
  ADD INDEX idx_polizas_borrador_progreso (progreso);

-- Borradores existentes: el paso sale de datos.step.
UPDATE polizas_borrador
  SET paso = CAST(JSON_VALUE(datos, '$.step') AS UNSIGNED)
  WHERE paso IS NULL AND JSON_VALUE(datos, '$.step') IS NOT NULL;
