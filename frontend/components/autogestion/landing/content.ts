// Contenido del landing de autogestión de Cober (Cober). Los textos
// genéricos del funnel se mantienen; los datos propios de la marca que todavía no
// están (beneficios por plan, cifras, contacto, datos legales) quedan como
// "[COMPLETAR: …]" visibles. El CTA lleva al form de inicio (app/autogestion/iniciar).
// Los nombres de PLANES tienen que coincidir con planes.nombre de la base: el
// cotizador busca la tarjeta por nombre.

export const CTA_HREF = '/autogestion/iniciar'

export const NAV_LINKS = [
  { href: '#planes', label: 'Planes' },
  { href: '#como-funciona', label: 'Cómo funciona' },
  { href: '#faq', label: 'Preguntas frecuentes' },
]

// [COMPLETAR: beneficio de autogestión de Cober]. Con los descuentos de la
// base (Promo General 25% + medio de pago hasta 50%) el máximo es 62,5%: confirmar el
// número a comunicar antes de reemplazar estos textos.
export const BENEFICIO_OFF = '[COMPLETAR: %] OFF'
export const BENEFICIO_VIGENCIA = '[COMPLETAR: vigencia de la promoción]'

export const HERO_PROOF = ['100% online', 'Sin llamadas', 'Sin intermediarios']

export const STEPS = [
  {
    n: '01',
    title: 'Ingresá tus datos',
    body: 'Contanos sobre vos y tu grupo familiar para ver las opciones disponibles.',
  },
  {
    n: '02',
    title: 'Conocé tus opciones',
    body: 'Verás los planes disponibles y el precio personalizado según tu información.',
  },
  {
    n: '03',
    title: 'Elegí tu plan',
    body: 'Seleccioná el plan de salud que mejor se adapte a tus necesidades.',
  },
  {
    n: '04',
    title: 'Completá tu afiliación',
    body: 'Realizá la declaración jurada de salud y el pago online.',
  },
]

export type PlanTier = 1 | 2 | 3 | 4

export const PLANES: {
  id: string
  tier: PlanTier
  name: string
  sub: string
  flag?: string
  features: string[]
}[] = [
  {
    id: 'bm200',
    tier: 1,
    name: 'BM200',
    sub: '[COMPLETAR: bajada BM200]',
    features: ['[COMPLETAR: beneficios BM200]'],
  },
  {
    id: 'bm400',
    tier: 2,
    name: 'BM400',
    sub: '[COMPLETAR: bajada BM400]',
    features: ['[COMPLETAR: beneficios BM400]'],
  },
  {
    id: 'bm500',
    tier: 3,
    name: 'BM500',
    sub: '[COMPLETAR: bajada BM500]',
    features: ['[COMPLETAR: beneficios BM500]'],
  },
]

export const COMPARATIVA_COLS = ['BM200', 'BM400', 'BM500']

/** Plan destacado ("Más elegido"). Fuente única: el flag en PLANES, no un índice.
 *  Sin flag (hasta tener el dato de Cober) no se destaca ninguno. */
export const PLAN_DESTACADO = PLANES.find((p) => p.flag)?.name ?? null

// [COMPLETAR: coberturas por plan de Cober]. Vacío = la comparativa no se muestra.
export const COMPARATIVA_ROWS: { label: string; v: [boolean, boolean, boolean] }[] = []

export const STATS = [
  { dt: '[COMPLETAR]', dd: 'años de experiencia' },
  { dt: '[COMPLETAR]', dd: 'afiliados activos' },
  { dt: '[COMPLETAR]', dd: 'satisfacción' },
  { dt: '[COMPLETAR]', dd: 'prestadores' },
]

export type FeatureIcon = 'red' | 'online' | 'atencion' | 'experiencia'

export const FEATURES: { icon: FeatureIcon; title: string; body: string }[] = [
  {
    icon: 'red',
    title: 'Amplia red de salud',
    body: 'Accedé a [COMPLETAR: cantidad] prestadores: profesionales, clínicas, hospitales y centros de salud.',
  },
  {
    icon: 'online',
    title: 'Salud, también online',
    body: 'Gestioná tu experiencia de salud y accedé a servicios digitales desde donde estés.',
  },
  {
    icon: 'atencion',
    title: 'Atención cuando la necesitás',
    body: 'Servicios de emergencia, atención médica y soporte diseñados para estar cuando más importa.',
  },
  {
    icon: 'experiencia',
    title: '[COMPLETAR: años] de experiencia',
    body: 'Trayectoria y respaldo en salud para que cuentes con lo mejor cuando lo necesitás.',
  },
]

// [COMPLETAR: testimonios reales de afiliados de Cober]. Vacío = la sección no se muestra.
export const TESTIMONIOS: { initials: string; quote: string; who: string; ctx: string }[] = []

export const FAQ = [
  {
    q: '¿Qué significa afiliarse por autogestión?',
    a: 'La autogestión significa que podés completar todo el proceso de afiliación de forma independiente, online y sin necesidad de coordinar con un asesor o vendedor. Vos manejás cada paso a tu ritmo.',
  },
  {
    q: '¿Necesito hablar con un asesor durante el proceso?',
    a: 'No. El proceso está diseñado para que puedas completarlo de forma totalmente autónoma. No necesitás llamadas ni reuniones. Si tenés alguna duda puntual, habrá canales de soporte disponibles.',
  },
  {
    q: '¿Qué información necesito para empezar?',
    a: 'Básicamente tus datos personales (DNI, fecha de nacimiento, domicilio) y los de quienes quieras incluir en tu grupo familiar. El proceso te irá guiando paso a paso.',
  },
  {
    q: '¿Cómo sé qué planes están disponibles para mí?',
    a: 'Al ingresar tus datos en el cotizador, el sistema te mostrará automáticamente los planes disponibles y el precio personalizado según tu perfil.',
  },
  {
    q: '¿Cómo se calcula mi precio final?',
    a: 'El precio final depende de tu edad, la composición de tu grupo familiar y las condiciones específicas de tu afiliación. Lo verás de forma clara antes de confirmar.',
  },
  {
    q: '¿Puedo incluir a mi grupo familiar?',
    a: 'Sí. Durante el proceso podés agregar a los integrantes de tu grupo familiar que quieras incluir en el plan.',
  },
  {
    q: '¿Qué es la declaración jurada de salud?',
    a: 'Es un formulario obligatorio donde declarás tu estado de salud actual. Es parte del proceso de afiliación y se completa online de forma guiada.',
  },
  {
    q: '¿Cómo completo el pago?',
    a: 'El pago se realiza online al finalizar el proceso. Podrás seleccionar entre los medios de pago disponibles al momento de la afiliación.',
  },
  {
    q: '¿Cuándo comienza mi cobertura?',
    a: 'La cobertura comienza según las condiciones de tu plan y fecha de afiliación. El detalle exacto te será informado durante el proceso.',
  },
  {
    q: '¿Qué pasa si tengo una duda durante el proceso?',
    a: 'La autogestión no significa que estés solo. Si surge alguna consulta, tendrás acceso a canales de soporte para ayudarte. El proceso es guiado y claro, pensado para que puedas completarlo sin inconvenientes.',
  },
]

export const FOOTER = {
  copy: '© COBER 2026 – Todos los derechos reservados – [COMPLETAR: domicilio]',
  tel: '',
  telLabel: '[COMPLETAR: teléfono]',
  email: '[COMPLETAR: email]',
  fine: 'RAZÓN SOCIAL: [COMPLETAR] | RNEMP N° [COMPLETAR] | CUIT [COMPLETAR]',
}

// Clases de plan por tier (literales para que Tailwind las genere en el build).
export const PLAN_BAR: Record<PlanTier, string> = {
  1: 'bg-plan-1',
  2: 'bg-plan-2',
  3: 'bg-plan-3',
  4: 'bg-plan-4',
}
export const PLAN_DOT = PLAN_BAR
export const PLAN_CHECK: Record<PlanTier, string> = {
  1: 'text-plan-1',
  2: 'text-plan-2',
  3: 'text-plan-3',
  4: 'text-plan-4',
}
