-- Migración: agregar `correo` a `clientes`
-- Fecha: 2026-09-01
-- Descripción: se captura el email (opcional) en /autogestion/iniciar para tener
--              desde el arranque el canal barato de contacto/confirmación
--              (hallazgo Etapa 1 "No se pide el email" de la auditoría 2026-08-28).
--              Se propaga a prospectos.correo cuando el cliente cotiza por primera vez.

ALTER TABLE clientes
  ADD COLUMN correo VARCHAR(150) NULL
    COMMENT 'Email opcional capturado en /iniciar; canal de confirmación al cliente'
    AFTER localidad;

SELECT 'Migración add_correo_to_clientes completada' AS resultado;
