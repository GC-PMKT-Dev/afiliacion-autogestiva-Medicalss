-- El formulario de inicio de autogestión ya no pide DNI ni email (doc
-- «Requerimientos autogestiva»): la cuenta se identifica por el teléfono que se
-- valida con el código de WhatsApp y el DNI se pide en el paso «Datos» de la
-- solicitud (se guarda al generarla). Por eso clientes.dni pasa a ser opcional.
-- El índice único uq_clientes_dni se mantiene: un DNI sigue siendo una sola
-- cuenta (MySQL/MariaDB admiten varios NULL en un índice único).
ALTER TABLE clientes
  MODIFY dni VARCHAR(20) NULL COMMENT 'DNI argentino, 7-8 dígitos. Opcional hasta que genera la solicitud (alta por teléfono verificado)';
