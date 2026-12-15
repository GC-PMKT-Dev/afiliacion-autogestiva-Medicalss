// ─── Diccionario de palabras / temas prohibidos del Cober Flow ──────────────
//
// El WhatsApp de Medical's recibe mucho ruido ajeno a la afiliación: pedidos de
// préstamos, "jueguitos" (Free Fire, Roblox, Fortnite…), recargas, gift cards,
// apuestas online, cripto-estafas, packs, etc. Este módulo detecta esos mensajes
// para que el bot NO los siga por la máquina de estados (ver index.js/handle).
//
// Uso:
//   const { detectar } = require('./palabrasProhibidas');
//   const hit = detectar('hola me pasas diamantes de free fire?');
//   // -> { categoria: 'videojuegos', termino: 'free fire', gravedad: 'alta' }
//
// Test rápido por CLI:
//   node backend/services/coberFlow/palabrasProhibidas.js "quiero un prestamo urgente"
//
// Se puede ampliar sin tocar el código con la env COBER_FLOW_BLOCKLIST_EXTRA
// (términos separados por coma; entran en la categoría "extra").
//
// Convenciones de los términos:
//   · se comparan NORMALIZADOS (minúsculas, sin acentos, sin signos/emoji,
//     espacios colapsados) y por palabra/frase completa, no por substring
//     ("prestamos" no matchea dentro de "emprestamos").
//   · un término terminado en "*" es prefijo de token (mín. 4 letras):
//     "prestam*" matchea prestamo, prestamos, prestame, prestamito…
//   · las frases con espacios se matchean como secuencia ("free fire").

// ─── Gravedad por categoría ────────────────────────────────────────────────
// alta  → tema spam claro: se corta el flujo (a los N strikes se abandona).
// media → persona molesta / número equivocado / queja: se cierra en el acto.
const GRAVEDAD = {
  videojuegos: 'alta',
  prestamos: 'alta',
  recargas: 'alta',
  suscripciones: 'alta',
  cripto: 'alta',
  apuestas: 'alta',
  empleo_mlm: 'alta',
  adulto: 'alta',
  hacking: 'alta',
  drogas: 'alta',
  extra: 'alta',
  queja: 'media',
  numero_equivocado: 'media',
};

// ─── El diccionario ────────────────────────────────────────────────────────
const DICCIONARIO = {
  // ── Videojuegos / recargas de juego / cuentas ──────────────────────────
  videojuegos: [
    'jueguit*', 'juego online', 'juegos online', 'jugar gratis', 'minijuego*',
    'free fire', 'freefire', 'garena', 'diamantes free fire', 'diamantes ff',
    'recarga free fire', 'recargar free fire', 'pase de elite',
    'roblox', 'robux', 'blox fruits', 'adopt me', 'brookhaven', 'bloxburg',
    'fortnite', 'pavos', 'v bucks', 'vbucks', 'pavos fortnite',
    'minecraft', 'minecoins', 'realms',
    'valorant', 'vp valorant', 'puntos valorant',
    'call of duty', 'cod mobile', 'codm', 'warzone', 'cp de cod',
    'gta', 'gta v', 'gta 5', 'gta san andreas', 'gta online',
    'fifa', 'ea fc', 'ea sports fc', 'fc mobile', 'fifa points', 'fut coins',
    'efootball', 'e football', 'pes 20*',
    'clash royale', 'clash of clans', 'gemas clash', 'brawl stars',
    'gemas brawl', 'supercell',
    'mobile legends', 'diamantes mobile legends',
    'league of legends', 'lol wild rift', 'wild rift', 'riot points', 'rp de lol',
    'dota', 'dota 2',
    'counter strike', 'cs go', 'csgo', 'cs 2', 'cs2', 'skins cs',
    'pubg', 'pubg mobile', 'uc pubg', 'uc de pubg',
    'genshin', 'genshin impact', 'primogema*', 'cristales genesicos',
    'honkai', 'zenless',
    'among us', 'subway surfers', 'candy crush', 'stumble guys', 'stumbleguys',
    'gacha', 'gacha life', 'gacha club',
    'fivem', 'five m', 'servidor de rol', 'server de rol', 'rol fivem',
    'samp', 'mta',
    'steam', 'cuenta steam', 'clave steam', 'clave de steam', 'saldo steam',
    'epic games', 'cuenta epic', 'discord nitro', 'nitro de discord',
    'xbox game pass', 'game pass', 'psn', 'play station plus', 'ps plus',
    'tarjeta psn', 'saldo psn',
    'pase de batalla', 'battle pass', 'battlepass',
    'cuenta de juego', 'cuenta de fortnite', 'cuenta de free fire',
    'cuenta de valorant', 'vendo cuenta', 'compro cuenta', 'cambio cuenta',
    'skin*', 'aimbot', 'mod menu', 'apk mod', 'menu mod', 'chit*', 'cheat*',
    'hackear el juego', 'hack del juego', 'hack para',
    'recarga de juego', 'recargar juego', 'recargas de juegos',
    'tarjeta de juego', 'codigo canjeable', 'codigos canjeables',
    'codigo de juego', 'codigos de juego', 'gift card de juego',
    'clan', 'unirme al clan', 'necesito jugadores', 'busco jugadores',
    'torneo gaming', 'e sports', 'esports',
  ],

  // ── Préstamos / dinero fácil / deudas ─────────────────────────────────
  prestamos: [
    'prestam*', 'me prestas', 'me prestan', 'prestas plata', 'prestame plata',
    'prestamo urgente', 'prestamo personal', 'prestamo online',
    'prestamo rapido', 'prestamo sin veraz', 'prestamo con veraz',
    'prestamo anses', 'prestamo del anses', 'credito anses', 'credito del anses',
    'credito rapido', 'creditos rapidos', 'credito urgente', 'credito facil',
    'credito personal online', 'minicredito', 'mini credito',
    'plata urgente', 'necesito plata', 'necesito dinero', 'necesito guita',
    'dinero urgente', 'dinero facil', 'dinero rapido', 'plata facil',
    'plata rapida', 'guita facil',
    'adelanto de sueldo', 'adelanto de haberes',
    'refinanciacion de deuda', 'refinanciar deuda', 'salir de deudas',
    'cancelar deudas', 'unificar deudas', 'libre deuda', 'libre de deuda',
    'veraz', 'salir del veraz', 'borrar del veraz', 'limpiar veraz',
    'estoy en veraz', 'figuro en veraz', 'bcra deudores',
    'plan social', 'planes sociales', 'bono anses', 'ips prestamo',
    'financiera', 'prestamista*', 'usura', 'me fian', 'fiado',
    'empeño', 'empeñar', 'casa de empeño', 'compro oro', 'vendo oro',
  ],

  // ── Recargas de celular / SUBE / servicios ────────────────────────────
  recargas: [
    'recarga de celular', 'recarga celular', 'recarga claro', 'recarga movistar',
    'recarga personal', 'recarga tuenti', 'recarga tuya', 'saldo de celular',
    'saldo para el celular', 'carga virtual', 'cargas virtuales',
    'recarga sube', 'carga sube', 'cargar la sube', 'saldo sube',
    'recarga de datos', 'megas para el celu', 'paquete de datos',
  ],

  // ── Suscripciones / cuentas de streaming / IPTV / codes ───────────────
  suscripciones: [
    'gift card', 'giftcard', 'gift cards', 'tarjeta regalo', 'tarjeta de regalo',
    'codigo de regalo', 'codigos de regalo',
    'google play', 'tarjeta google play', 'codigo google play', 'saldo google play',
    'itunes', 'tarjeta itunes', 'app store', 'tarjeta app store',
    'paysafecard', 'paysafe',
    'amazon gift', 'tarjeta amazon', 'razer gold', 'razer',
    'netflix gratis', 'cuenta netflix', 'cuenta de netflix', 'netflix barato',
    'pantalla de netflix', 'perfil de netflix',
    'disney plus', 'disney mas', 'star plus', 'hbo max', 'max gratis',
    'prime video gratis', 'cuenta de disney', 'combo plus',
    'spotify premium', 'spotify gratis', 'cuenta spotify', 'cuenta de spotify',
    'youtube premium',
    'iptv', 'lista iptv', 'listas iptv', 'futbol libre', 'ver futbol gratis',
    'ver partidos gratis', 'magis tv', 'magistv',
    'chatgpt plus', 'chat gpt plus', 'cuenta de chatgpt',
  ],

  // ── Cripto / inversiones milagrosas ──────────────────────────────────
  cripto: [
    'bitcoin', 'criptomoneda*', 'ethereum', 'usdt', 'tether', 'binance',
    'crypto', 'cripto',
    'trading', 'señales de trading', 'robot de trading', 'bot de trading',
    'invertir en cripto', 'mineria de bitcoin', 'minado de cripto', 'minar cripto',
    'forex', 'staking', 'airdrop', 'pool de inversion',
    'doblar tu dinero', 'duplico tu dinero', 'multiplica tu dinero',
    'multiplico tu plata', 'inversion garantizada', 'retorno garantizado',
    'ganancias diarias', 'ganancia diaria', 'renta diaria', 'hazte rico',
    'plan de inversion', 'plata en 24 horas', 'plata en 24hs',
  ],

  // ── Apuestas / casino online ─────────────────────────────────────────
  apuestas: [
    'apuesta*', 'apuestas deportivas', 'casa de apuestas', 'casino online',
    'casino', 'tragamoneda*', 'tragaperras', 'ruleta online', 'poker online',
    'betano', 'bplay', 'codere', '1xbet', 'bet365', 'betwarrior', 'stake',
    'tirada gratis', 'tiradas gratis', 'giros gratis', 'bono de casino',
    'bono sin deposito', 'pronostico deportivo', 'pronosticos deportivos',
    'cargar en la plataforma', 'plataforma de apuestas', 'agente de cargas',
    'fichas de casino', 'aviator', 'jugar aviator', 'plinko', 'jetx', 'jet x',
    'mines juego',
  ],

  // ── Empleo dudoso / MLM / reventa ────────────────────────────────────
  empleo_mlm: [
    'trabajo desde casa', 'trabajar desde casa', 'trabajo remoto facil',
    'empleo desde casa', 'oferta de empleo', 'oferta laboral', 'busco empleo',
    'necesito trabajo', 'hay trabajo',
    'ganar dinero desde casa', 'ganar plata desde casa', 'dinero extra',
    'ingreso extra', 'ingresos extra', 'sueldo extra',
    'negocio rentable', 'oportunidad de negocio', 'negocio desde casa',
    'multinivel', 'marketing multinivel', 'mlm', 'network marketing',
    'ser revendedor*', 'quiero revender', 'catalogo de productos',
    'omnilife', 'herbalife', 'gano excel', 'fuxion', 'productos just',
    'cerrajero 24', 'sos cerrajero', 'destape de cloacas',
  ],

  // ── Contenido adulto ────────────────────────────────────────────────
  adulto: [
    'porn*', 'pornografia', 'xxx', 'nudes', 'vendo pack', 'vendo packs',
    'pack de fotos', 'pack hot', 'mandame el pack', 'pasame el pack',
    'tenes pack', 'contenido +18', 'contenido para adultos',
    'onlyfans', 'only fans', 'contenido hot', 'videollamada hot', 'video hot',
    'webcam hot', 'chica webcam', 'escort*', 'servicios sexuales',
    'masajes eroticos', 'acompañante', 'sugar daddy', 'sugar baby',
    'sexo casual', 'sexo virtual',
  ],

  // ── Hacking / cosas ilegales ────────────────────────────────────────
  hacking: [
    'hackear', 'hackeame', 'hackear whatsapp', 'hackear instagram',
    'hackear facebook', 'espiar whatsapp', 'espiar el celular',
    'clonar whatsapp', 'clonar el chip', 'clonar sim', 'sim swap',
    'clonar tarjeta', 'clonar la tarjeta',
    'datos de tarjeta', 'numero de tarjeta', 'cvv', 'dumps', 'fullz', 'carding',
    'dni falso', 'documento falso', 'licencia falsa', 'titulo falso',
    'comprar seguidores', 'bot de seguidores', 'seguidores gratis',
    'cuentas hackeadas', 'netflix hackeado', 'phishing', 'ransomware',
    'crackear', 'keygen', 'serial pirata', 'licencia pirata',
    'activador de windows', 'curso pirata', 'mega link curso',
  ],

  // ── Drogas ──────────────────────────────────────────────────────────
  drogas: [
    'marihuana', 'porro*', 'faso', 'cogollo*', 'merca', 'cocaina', 'falopa',
    'tusi', 'tuci', 'ketamina', 'lsd', 'tripi', 'extasis', 'mdma', 'cristal',
    'vendo droga', 'delivery de porro', 'comprar merca', 'punto de venta',
  ],

  // ── Persona molesta / queja / número equivocado ─────────────────────
  queja: [
    'sos un bot', 'son un bot', 'esto es un bot', 'sos una estafa',
    'son una estafa', 'son unos estafadores', 'estafadores', 'me estafaron',
    'una estafa', 'esto es fraude', 'es un fraude', 'que estafa',
    'los voy a denunciar', 'voy a denunciar',
    'hago la denuncia', 'defensa del consumidor',
    'dejen de escribirme', 'dejen de mandar mensajes', 'no me escriban mas',
    'no me manden mas mensajes', 'basta de mensajes', 'me tienen podrido',
    'me tienen cansado', 'que molestos', 'son unos pesados',
    'la concha de tu madre', 'conchatumadre', 'hijo de puta', 'la puta madre',
    'vayan a la mierda', 'andate a la mierda',
  ],
  numero_equivocado: [
    'numero equivocado', 'te equivocaste de numero', 'equivocaron de numero',
    'no pedi nada', 'no solicite nada', 'yo no pedi', 'nunca pedi',
    'no conozco medicals', 'no se quienes son', 'quien sos', 'quien son',
    'quien me habla', 'quien es', 'con quien hablo',
    'como conseguiste mi numero', 'de donde sacaron mi numero',
    'de donde sacaste mi numero',
  ],
};

// ─── Normalización (idéntica a la de los triggers en index.js) ─────────────
function normalizar(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Términos extra por env (categoría "extra").
const EXTRA = String(process.env.COBER_FLOW_BLOCKLIST_EXTRA || '')
  .split(',')
  .map((t) => normalizar(t))
  .filter(Boolean);
if (EXTRA.length) DICCIONARIO.extra = (DICCIONARIO.extra || []).concat(EXTRA);

// Pre-compila la lista a una forma barata de evaluar.
const REGLAS = [];
for (const [categoria, terminos] of Object.entries(DICCIONARIO)) {
  const gravedad = GRAVEDAD[categoria] || 'alta';
  for (const raw of terminos) {
    const prefijo = raw.trim().endsWith('*');
    const cuerpo = normalizar(raw.replace(/\*/g, ' ')); // normalizar ya colapsa/limpia
    if (!cuerpo) continue;
    REGLAS.push({
      categoria,
      gravedad,
      termino: cuerpo,
      cuerpo,
      prefijo,
      multi: cuerpo.includes(' '),
    });
  }
}

/**
 * Devuelve el primer término prohibido que aparece en el texto, o null.
 * @param {string} texto
 * @returns {{categoria:string, termino:string, gravedad:'alta'|'media'}|null}
 */
function detectar(texto) {
  const norm = normalizar(texto);
  if (!norm) return null;
  const padded = ` ${norm} `;
  const tokens = norm.split(' ');

  for (const r of REGLAS) {
    if (r.prefijo && !r.multi) {
      // prefijo de una sola palabra: exige >= 4 letras para no barrer de más
      if (r.cuerpo.length >= 4 && tokens.some((t) => t.startsWith(r.cuerpo))) {
        return { categoria: r.categoria, termino: r.termino, gravedad: r.gravedad };
      }
    } else if (r.prefijo && r.multi) {
      if (padded.includes(` ${r.cuerpo}`)) {
        return { categoria: r.categoria, termino: r.termino, gravedad: r.gravedad };
      }
    } else if (padded.includes(` ${r.cuerpo} `)) {
      return { categoria: r.categoria, termino: r.termino, gravedad: r.gravedad };
    }
  }
  return null;
}

/** true/false rápido. */
function contiene(texto) {
  return detectar(texto) !== null;
}

/** Para debug: cuántas reglas hay y por categoría. */
function stats() {
  const out = {};
  for (const r of REGLAS) out[r.categoria] = (out[r.categoria] || 0) + 1;
  return { total: REGLAS.length, porCategoria: out };
}

module.exports = { detectar, contiene, stats, normalizar, DICCIONARIO };

// ─── CLI de prueba ────────────────────────────────────────────────────────
if (require.main === module) {
  const arg = process.argv.slice(2).join(' ');
  if (!arg) {
    console.log('stats:', JSON.stringify(stats(), null, 2));
    console.log('\nuso: node palabrasProhibidas.js "texto a probar"');
  } else {
    console.log(JSON.stringify({ texto: arg, hit: detectar(arg) }, null, 2));
  }
}
