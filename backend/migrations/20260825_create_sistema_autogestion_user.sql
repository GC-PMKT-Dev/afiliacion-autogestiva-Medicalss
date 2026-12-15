-- Usuario "sistema" para atribuir subido_por en poliza_documentos cuando el
-- documento lo sube un cliente por autogestión web (sin vendedor asignado,
-- created_by = NULL en polizas). subido_por es NOT NULL con FK a users(id),
-- así que no admite NULL como sí admite polizas.created_by.
-- is_enabled = 0 y password inutilizable: esta cuenta nunca puede loguearse.
INSERT INTO users (first_name, last_name, email, password, role, is_enabled, verified)
VALUES ('Autogestión', 'Web (sistema)', 'sistema.autogestion@cober.internal', '$2b$10$uDSwVCsyXngdhMDXV0ETBeNGzVtXcZMAq6HgI9yjhripZ5G8lM3WC', 1, 0, 1);
