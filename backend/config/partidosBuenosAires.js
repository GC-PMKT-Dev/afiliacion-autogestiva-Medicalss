/**
 * Mapeo de localidades/municipios a partidos de la Provincia de Buenos Aires
 * Basado en la división administrativa oficial (2024)
 */

const MUNICIPIOS_BA = {
  // Partidos del Gran Buenos Aires (conurbano + zona sur)
  'Almirante Brown': { partido: 'Almirante Brown', region: 'Sur' },
  'Avellaneda': { partido: 'Avellaneda', region: 'Sur' },
  'Berazategui': { partido: 'Berazategui', region: 'Sur' },
  'Brandsen': { partido: 'Brandsen', region: 'Sur' },
  'Cañuelas': { partido: 'Cañuelas', region: 'Sudoeste' },
  'Esteban Echeverría': { partido: 'Esteban Echeverría', region: 'Sur' },
  'Exaltación de la Cruz': { partido: 'Exaltación de la Cruz', region: 'Noroeste' },
  'Florencio Varela': { partido: 'Florencio Varela', region: 'Sur' },
  'Gral. Las Heras': { partido: 'Gral. Las Heras', region: 'Sur' },
  'Gral. Pueyrredón': { partido: 'Gral. Pueyrredón', region: 'Sudeste' },
  'Gral. Rodríguez': { partido: 'Gral. Rodríguez', region: 'Sudoeste' },
  'Gral. San Martín': { partido: 'Gral. San Martín', region: 'Norte' },
  'Gral. Villegas': { partido: 'Gral. Villegas', region: 'Noroeste' },
  'Gonzalez Catán': { partido: 'González Catán', region: 'Sur' },
  'Hipólito Yrigoyen': { partido: 'Hipólito Yrigoyen', region: 'Centro' },
  'Ituzaingó': { partido: 'Ituzaingó', region: 'Oeste' },
  'José C. Paz': { partido: 'José C. Paz', region: 'Noroeste' },
  'La Matanza': { partido: 'La Matanza', region: 'Oeste' },
  'Lanús': { partido: 'Lanús', region: 'Sur' },
  'La Plata': { partido: 'La Plata', region: 'Sudeste' },
  'Lomas de Zamora': { partido: 'Lomas de Zamora', region: 'Sur' },
  'Luján': { partido: 'Luján', region: 'Noroeste' },
  'Magdalena': { partido: 'Magdalena', region: 'Sudeste' },
  'Malvinas Argentinas': { partido: 'Malvinas Argentinas', region: 'Noroeste' },
  'Marcos Paz': { partido: 'Marcos Paz', region: 'Sudoeste' },
  'Matanza': { partido: 'La Matanza', region: 'Oeste' },
  'Merlo': { partido: 'Merlo', region: 'Oeste' },
  'Moreno': { partido: 'Moreno', region: 'Sudoeste' },
  'Moron': { partido: 'Morón', region: 'Oeste' },
  'Morón': { partido: 'Morón', region: 'Oeste' },
  'Navarro': { partido: 'Navarro', region: 'Sur' },
  'Olavarría': { partido: 'Olavarría', region: 'Centro' },
  'Pila': { partido: 'Pila', region: 'Sudeste' },
  'Pilar': { partido: 'Pilar', region: 'Noroeste' },
  'Presidente Perón': { partido: 'Presidente Perón', region: 'Sur' },
  'Quilmes': { partido: 'Quilmes', region: 'Sur' },
  'Ramallo': { partido: 'Ramallo', region: 'Noroeste' },
  'Ranchos': { partido: 'Ranchos', region: 'Sudoeste' },
  'Reconstrucción': { partido: 'Reconstrucción', region: 'Sudoeste' },
  'Rivadavia': { partido: 'Rivadavia', region: 'Centro' },
  'Rojas': { partido: 'Rojas', region: 'Noroeste' },
  'Roque Pérez': { partido: 'Roque Pérez', region: 'Sudoeste' },
  'Salto': { partido: 'Salto', region: 'Centro' },
  'Saladillo': { partido: 'Saladillo', region: 'Centro' },
  'San Andrés de Giles': { partido: 'San Andrés de Giles', region: 'Centro' },
  'San Antonio de Areco': { partido: 'San Antonio de Areco', region: 'Noroeste' },
  'San Cayetano': { partido: 'San Cayetano', region: 'Sudeste' },
  'San Fernando': { partido: 'San Fernando', region: 'Norte' },
  'San Isidro': { partido: 'San Isidro', region: 'Norte' },
  'San Martín': { partido: 'Gral. San Martín', region: 'Norte' },
  'San Miguel': { partido: 'San Miguel', region: 'Noroeste' },
  'San Vicente': { partido: 'San Vicente', region: 'Sur' },
  'Suipacha': { partido: 'Suipacha', region: 'Sudoeste' },
  'Tandil': { partido: 'Tandil', region: 'Sudeste' },
  'Tapalqué': { partido: 'Tapalqué', region: 'Centro' },
  'Tigre': { partido: 'Tigre', region: 'Noroeste' },
  'Tordillo': { partido: 'Tordillo', region: 'Sudeste' },
  'Tornquist': { partido: 'Tornquist', region: 'Sudeste' },
  'Trenque Lauquen': { partido: 'Trenque Lauquen', region: 'Noroeste' },
  'Tres Arroyos': { partido: 'Tres Arroyos', region: 'Sudeste' },
  'Tres Lomas': { partido: 'Tres Lomas', region: 'Centro' },
  'Udaondo': { partido: 'Udaondo', region: 'Sudoeste' },
  'Vergara': { partido: 'Vergara', region: 'Sudoeste' },
  'Vicente López': { partido: 'Vicente López', region: 'Norte' },
  'Villarino': { partido: 'Villarino', region: 'Sudeste' },
  'Villisca': { partido: 'Villisca', region: 'Centro' },
  'Zárate': { partido: 'Zárate', region: 'Noroeste' },

  // Partidos adicionales de PBA presentes en la base de datos
  'Tres de Febrero': { partido: 'Tres de Febrero', region: 'Oeste' },
  'Ezeiza': { partido: 'Ezeiza', region: 'Sur' },
  'Campana': { partido: 'Campana', region: 'Noroeste' },
  'Hurlingham': { partido: 'Hurlingham', region: 'Oeste' },
  'General San Martín': { partido: 'Gral. San Martín', region: 'Norte' },
  'Escobar': { partido: 'Escobar', region: 'Noroeste' },
  'San Nicolás': { partido: 'San Nicolás', region: 'Noroeste' },
  'Mar del Plata': { partido: 'Gral. Pueyrredón', region: 'Sudeste' },
  'Bahía Blanca': { partido: 'Bahía Blanca', region: 'Sudoeste' },
  'Azul': { partido: 'Azul', region: 'Centro' },
  'Pergamino': { partido: 'Pergamino', region: 'Noroeste' },
  'General Rodríguez': { partido: 'Gral. Rodríguez', region: 'Sudoeste' },
  'Necochea': { partido: 'Necochea', region: 'Sudeste' },
  'Junín': { partido: 'Junín', region: 'Noroeste' },
  'Chivilcoy': { partido: 'Chivilcoy', region: 'Centro' },

  // CABA — Ciudad Autónoma de Buenos Aires (variantes frecuentes en la BD)
  'CABA': { partido: 'CABA', region: 'CABA' },
  'C.A.B.A.': { partido: 'CABA', region: 'CABA' },
  'C.A.B.A': { partido: 'CABA', region: 'CABA' },
  'Capital Federal': { partido: 'CABA', region: 'CABA' },
  'Ciudad de Buenos Aires': { partido: 'CABA', region: 'CABA' },
  'Ciudad Autónoma de Buenos Aires': { partido: 'CABA', region: 'CABA' },
  'Ciudad Autonoma de Buenos Aires': { partido: 'CABA', region: 'CABA' },
};

/**
 * Lista blanca de partidos/municipios válidos de PBA (en minúsculas para búsqueda)
 */
const PARTIDOS_VALIDOS = Object.keys(MUNICIPIOS_BA).map(m => m.toLowerCase());

/**
 * Mapear una localidad a su partido correspondiente
 */
function mapLocalidadToPartido(localidad) {
  if (!localidad) return null;
  const normalized = localidad.trim();
  const key = Object.keys(MUNICIPIOS_BA).find(
    k => k.toLowerCase() === normalized.toLowerCase()
  );
  return key ? MUNICIPIOS_BA[key].partido : null;
}

/**
 * Validar si una localidad está en PBA
 */
function isValidLocalidadBA(localidad) {
  if (!localidad) return false;
  const normalized = localidad.trim().toLowerCase();
  return PARTIDOS_VALIDOS.includes(normalized);
}

/* ─────────────────────────────────────────────────────────────────────────────
 * AMBA — zona donde se puede completar la afiliación por autogestión web.
 * = CABA + 24 partidos del Gran Buenos Aires (INDEC) + un puñado del 2º/3er
 *   cordón que la operación cubre. La Plata, Mar del Plata y el interior de PBA
 *   quedan AFUERA. Para ampliar/reducir la cobertura: editar esta lista.
 * Los strings deben coincidir EXACTO con los `.partido` de MUNICIPIOS_BA.
 * ──────────────────────────────────────────────────────────────────────────── */
const PARTIDOS_AMBA = [
  'CABA',
  // 24 partidos del GBA (INDEC)
  'Almirante Brown', 'Avellaneda', 'Berazategui', 'Esteban Echeverría', 'Ezeiza',
  'Florencio Varela', 'Gral. San Martín', 'Hurlingham', 'Ituzaingó', 'José C. Paz',
  'La Matanza', 'Lanús', 'Lomas de Zamora', 'Malvinas Argentinas', 'Merlo',
  'Moreno', 'Morón', 'Quilmes', 'San Fernando', 'San Isidro', 'San Miguel',
  'Tigre', 'Tres de Febrero', 'Vicente López',
  // 2º / 3er cordón que la operación cubre (ajustable)
  'Pilar', 'Escobar', 'Presidente Perón', 'San Vicente', 'Cañuelas',
  'Marcos Paz', 'Gral. Rodríguez',
];
const PARTIDOS_AMBA_SET = new Set(PARTIDOS_AMBA.map((p) => p.toLowerCase()));

function _norm(s) {
  return String(s || '').trim();
}

/**
 * Resuelve una localidad al partido canónico de AMBA, o null si está fuera.
 * @param {string} localidad  Nombre "fino" (barrio/localidad) — lo que el usuario ve.
 * @param {{ partidoHint?: string, provinciaHint?: string }} [opts]
 *        partidoHint  = administrative_area_level_2 de Google (ideal).
 *        provinciaHint = administrative_area_level_1 de Google.
 * @returns {string|null} partido canónico ('CABA', 'La Matanza', ...) o null.
 */
function resolverPartidoAMBA(localidad, opts = {}) {
  const { partidoHint, provinciaHint } = opts;

  // 1) CABA por provincia o por el propio nombre
  const cabaRe = /ciudad\s*aut[oó]noma|capital\s*federal|\bc\.?\s*a\.?\s*b\.?\s*a\.?\b/i;
  if (cabaRe.test(_norm(provinciaHint)) || cabaRe.test(_norm(localidad)) || cabaRe.test(_norm(partidoHint))) {
    return 'CABA';
  }

  // 2) Por partido: hint de Google (admin2) o el string de localidad
  for (const raw of [partidoHint, localidad].map(_norm).filter(Boolean)) {
    const limpio = raw.replace(/^partido de\s+/i, '').replace(/\s+partido$/i, '').trim();
    const canon = mapLocalidadToPartido(limpio) || mapLocalidadToPartido(raw) || limpio;
    if (canon && PARTIDOS_AMBA_SET.has(canon.toLowerCase())) {
      return PARTIDOS_AMBA.find((p) => p.toLowerCase() === canon.toLowerCase()) || canon;
    }
  }

  // 3) String compuesto ("Barrio, Partido, Provincia"): buscar un partido AMBA contenido
  const hay = _norm(localidad).toLowerCase();
  for (const p of PARTIDOS_AMBA) {
    if (p !== 'CABA' && hay.includes(p.toLowerCase())) return p;
  }

  return null; // fuera de AMBA
}

function esAMBA(localidad, opts) {
  return resolverPartidoAMBA(localidad, opts) !== null;
}

const PROVINCIA_CABA = 'Ciudad Autónoma de Buenos Aires';
const PROVINCIA_BA = 'Buenos Aires';

/**
 * Catálogo de zonas habilitadas para la afiliación 100% online, listo para
 * poblar un <select> en el front. Deriva de PARTIDOS_AMBA (única fuente de
 * verdad; el back revalida igual con resolverPartidoAMBA). CABA primero, el
 * resto alfabético (es-AR).
 * @returns {{ partido: string, provincia: string }[]}
 */
function listarLocalidadesHabilitadas() {
  const resto = PARTIDOS_AMBA
    .filter((p) => p !== 'CABA')
    .sort((a, b) => a.localeCompare(b, 'es'));
  return [
    { partido: 'CABA', provincia: PROVINCIA_CABA },
    ...resto.map((partido) => ({ partido, provincia: PROVINCIA_BA })),
  ];
}

module.exports = {
  MUNICIPIOS_BA,
  PARTIDOS_VALIDOS,
  PARTIDOS_AMBA,
  mapLocalidadToPartido,
  isValidLocalidadBA,
  resolverPartidoAMBA,
  esAMBA,
  listarLocalidadesHabilitadas
};
