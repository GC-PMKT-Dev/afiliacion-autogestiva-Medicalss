-- Usuarios de prueba para trabajar en local. Documentados también en CONTRIBUIR.md.
-- Contraseña para los dos: Prueba123!
-- Solo ADMIN (3) y BACK_OFFICE (4) pueden loguearse (ver backend/constants/roles.js).

INSERT INTO users
  (first_name, last_name, email, password, role, verified, is_enabled)
VALUES
  ('Admin', 'Prueba', 'admin@local.test',
   '$2b$12$e.rxezgv7Rf2oE5B/wZ2KuT84b0iXByXTbF9ZgpSs0NgEAihRJupu', 3, 1, 1),
  ('BackOffice', 'Prueba', 'backoffice@local.test',
   '$2b$12$e.rxezgv7Rf2oE5B/wZ2KuT84b0iXByXTbF9ZgpSs0NgEAihRJupu', 4, 1, 1);
