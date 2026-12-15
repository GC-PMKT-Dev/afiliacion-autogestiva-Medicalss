-- Amplía prospectos.estado con los estados que ofrecen los paneles (admin y
-- back office) y que faltaban en el ENUM. Sin esto, cambiar el estado de un
-- prospecto sin vendedor asignado (autogestión) a, p. ej., «Póliza generada»
-- fallaba: ahí el estado vive sólo en prospectos.estado.
-- Aditiva: conserva los 18 valores existentes.
ALTER TABLE prospectos MODIFY estado ENUM(
  'Lead',
  '1º Contacto',
  'Calificado Cotización',
  'Calificado Póliza',
  'Calificado Pago',
  'Venta',
  'Fuera de zona',
  'Fuera de edad',
  'Preexistencia',
  'Reafiliación',
  'No contesta',
  'prueba interna',
  'Ya es socio',
  'Busca otra Cobertura',
  'Teléfono erróneo',
  'No le interesa (económico)',
  'No le interesa cartilla',
  'Dato repetido',
  'WhatsApp enviado',
  'Llamada telefónica',
  'Conversación iniciada por WhatsApp',
  'Promoción aplicada',
  'Póliza iniciada',
  'Póliza generada',
  'Póliza enviada a supervisor',
  'Póliza pendiente a firma',
  'Póliza firmada',
  'No busca cobertura médica'
) NULL DEFAULT NULL;
