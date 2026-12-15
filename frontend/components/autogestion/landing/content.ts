// Contenido del landing de autogestión de Medical's. Texto tomado 1:1 de
// public/lp/afiliacion-online/index.html. El CTA lleva al form de
// inicio del funnel (app/autogestion/iniciar).

export const CTA_HREF = '/autogestion/iniciar'

export const NAV_LINKS = [
  { href: '#planes', label: 'Planes' },
  { href: '#como-funciona', label: 'Cómo funciona' },
  { href: '#faq', label: 'Preguntas frecuentes' },
]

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
    id: 'md150',
    tier: 1,
    name: 'MD150',
    sub: 'Cobertura esencial',
    features: [
      'Emergencias y Telemedicina 24hs',
      '40% OFF en farmacias',
      '20 sesiones de Psicología',
      '20 sesiones de Kinesiología',
      '50% OFF en gimnasios',
    ],
  },
  {
    id: 'md250',
    tier: 2,
    name: 'MD250',
    sub: 'Cobertura ampliada',
    flag: 'Más elegido',
    features: [
      'Internación con hab. individual',
      'Asistencia al viajero nacional e internacional',
      '30 sesiones de Psicología',
      '30 sesiones de Kinesiología',
      '1 par de anteojos por año',
    ],
  },
  {
    id: 'md350',
    tier: 3,
    name: 'MD350',
    sub: 'Cobertura completa',
    features: [
      '50% OFF en farmacias',
      'Asistencia al viajero nacional e internacional',
      '30 sesiones de Psicología',
      '30 sesiones de Kinesiología',
      '1 par de anteojos por año',
    ],
  },
  {
    id: 'md450',
    tier: 4,
    name: 'MD450',
    sub: 'Cobertura premium',
    features: [
      'Médico a domicilio',
      'Odontología',
      '40 sesiones de Psicología',
      '40 sesiones de Kinesiología',
      'Reintegros',
    ],
  },
]

export const COMPARATIVA_COLS = ['MD150', 'MD250', 'MD350', 'MD450']

/** Plan destacado ("Más elegido"). Fuente única: el flag en PLANES, no un índice. */
export const PLAN_DESTACADO = PLANES.find((p) => p.flag)?.name ?? null

export const COMPARATIVA_ROWS: { label: string; v: [boolean, boolean, boolean, boolean] }[] = [
  { label: 'Médico de cabecera', v: [true, true, true, true] },
  { label: 'Emergencias', v: [true, true, true, true] },
  { label: 'Especialistas básicos', v: [true, true, true, true] },
  { label: 'Laboratorio', v: [true, true, true, true] },
  { label: 'Internación en red', v: [false, true, true, true] },
  { label: 'Maternidad y pediatría', v: [false, true, true, true] },
  { label: 'Diagnóstico por imagen', v: [false, false, true, true] },
  { label: 'Salud mental', v: [false, false, true, true] },
  { label: 'Cobertura odontológica', v: [false, false, false, true] },
  { label: 'Habitación individual', v: [false, false, false, true] },
]

export const STATS = [
  { dt: '35+', dd: 'años de experiencia' },
  { dt: '50K+', dd: 'afiliados activos' },
  { dt: '98%', dd: 'satisfacción' },
  { dt: '2.000+', dd: 'prestadores' },
]

export type FeatureIcon = 'red' | 'online' | 'atencion' | 'experiencia'

export const FEATURES: { icon: FeatureIcon; title: string; body: string }[] = [
  {
    icon: 'red',
    title: 'Amplia red de salud',
    body: 'Accedé a más de 2.000 prestadores: profesionales, clínicas, hospitales y centros de salud.',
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
    title: '+35 años de experiencia',
    body: 'Trayectoria y respaldo en salud para que cuentes con lo mejor cuando lo necesitás.',
  },
]

export const TESTIMONIOS = [
  {
    initials: 'VR',
    quote:
      '“Pude comparar las opciones y completar todo desde casa. Fue mucho más simple de lo que esperaba.”',
    who: 'Valentina R., 31',
    ctx: 'Afiliación online',
  },
  {
    initials: 'MS',
    quote:
      '“Me gustó que pude hacer todo a mi ritmo, sin que nadie me llame ni me presione. Lo hice en unos pocos minutos.”',
    who: 'Mateo S., 27',
    ctx: 'Afiliación online',
  },
  {
    initials: 'LF',
    quote:
      '“Elegí el plan que me convenía, hice la declaración y el pago sin salir del sillón. Muy sencillo.”',
    who: 'Lucía F., 34',
    ctx: 'Afiliación online',
  },
]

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
  copy: '© MEDICALS 2026 – Todos los derechos reservados – Marcelo T. De Alvear 2225 C1122AAI, Ciudad Autónoma de Buenos Aires',
  tel: '+541143739999',
  telLabel: '(011) 4373‑9999',
  email: 'info@medicals.ar',
  fine: "RAZÓN SOCIAL: MEDICAL'S ORGANIZATION DE PRESTACIONES MÉDICAS PRIVADAS SOCIEDAD ANÓNIMA | RNEMP N° 1-11186 | CUIT 33578615399",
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
