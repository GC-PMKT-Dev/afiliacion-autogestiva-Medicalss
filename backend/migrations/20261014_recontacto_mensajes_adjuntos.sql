-- Adjuntos en el módulo de recontacto por WhatsApp (bandeja de back office):
-- hasta ahora un audio/imagen entrante quedaba sólo como «📎 Archivo multimedia».
-- El webhook lo descarga (cuenta TWILIO_RECONTACTO_*) y guarda acá la URL pública
-- (/api/uploads/whatsapp/recibidos/...) y el tipo MIME, para poder escucharlo/verlo.
ALTER TABLE recontacto_mensajes
  ADD COLUMN archivo_url VARCHAR(500) NULL AFTER error_detalle,
  ADD COLUMN archivo_tipo VARCHAR(100) NULL AFTER archivo_url;
