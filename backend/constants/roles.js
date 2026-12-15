const ROLES = {
    VENDEDOR: 1,
    SUPERVISOR: 2,
    ADMIN: 3,
    BACK_OFFICE: 4,
    ADMINISTRATIVO: 5,
};

// Roles que pueden iniciar sesión y usar la API de staff. Vendedor, supervisor y
// administrativo quedaron sin acceso al cerrar frontv1: siguen existiendo como
// registros (p.ej. para la autoasignación de prospectos) pero no ingresan.
// No enumerable para no aparecer si alguien recorre ROLES con Object.values.
Object.defineProperty(ROLES, 'CON_ACCESO', { value: [ROLES.ADMIN, ROLES.BACK_OFFICE] });

module.exports = ROLES;