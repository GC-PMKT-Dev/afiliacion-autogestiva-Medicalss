// Detección de mensajes de WhatsApp entrantes que NO tienen que ver con lo que
// ofrece Medical's (medicina prepaga): pedidos de préstamos/créditos, juego,
// apuestas, casino, etc. Cuando llega uno, el webhook responde con un texto
// aclaratorio y cierra la conversación (así el vendedor no pierde tiempo).
//
// La lista es conservadora a propósito: sólo términos con muy baja chance de
// aparecer en una consulta legítima de un plan de salud. NO se incluyen
// "cuota", "plata", "dinero", "juego" sueltos (falsos positivos).

const PATRONES_FUERA_DE_ALCANCE = [
  // Préstamos / crédito / financieras
  /\bpr[eé]stamos?\b/i,
  /\bpr[eé]stame\b/i,
  /\bcr[eé]ditos?\b/i,
  /\bfinancier[ao]s?\b/i,
  /\bfinanciamient[oa]\b/i,
  /\bplata\s*ya\b/i,
  /\bdinero\s*(urgente|r[aá]pido|ya)\b/i,
  /\befectivo\s*(ya|r[aá]pido|urgente)\b/i,
  /\busura\b/i,
  // Juego / apuestas / casino
  /\bapuestas?\b/i,
  /\bapostar\b/i,
  /\bcasinos?\b/i,
  /\btragamonedas\b/i,
  /\btragaperras\b/i,
  /\bruleta\b/i,
  /\bp[oó]ker\b/i,
  /\bblackjack\b/i,
  /\bquiniela\b/i,
  /\bloter[ií]as?\b/i,
  /\bbet365\b/i,
  /\b1xbet\b/i,
  /\bbetano\b/i,
  /\bcodere\b/i,
  /\bbwin\b/i,
  /\bgiros\s*gratis\b/i,
  /\btiradas\s*gratis\b/i,
  /\bbono\s*de\s*bienvenida\b/i,
  /\bjuego\s*online\b/i,
  /\bjuegos\s*online\b/i,
  /\bjugar\s*y\s*ganar\b/i,
  /\bganar\s*dinero\b/i,
];

const RESPUESTA_FUERA_DE_ALCANCE =
  'Hola 👋 Medical\'s es una empresa de medicina prepaga: sólo ofrecemos planes de ' +
  'salud y cobertura médica. No ofrecemos préstamos, créditos, juegos ni apuestas. ' +
  'Si te interesa conocer nuestros planes de salud, con gusto te ayudamos. ¡Que tengas un buen día!';

/** @returns {boolean} true si el texto parece una consulta fuera del alcance. */
function esConsultaFueraDeAlcance(texto) {
  if (!texto || typeof texto !== 'string') return false;
  return PATRONES_FUERA_DE_ALCANCE.some((re) => re.test(texto));
}

module.exports = {
  PATRONES_FUERA_DE_ALCANCE,
  RESPUESTA_FUERA_DE_ALCANCE,
  esConsultaFueraDeAlcance,
};
