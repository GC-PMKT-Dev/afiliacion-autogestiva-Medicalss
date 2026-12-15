export interface PreguntaSalud {
  id: string
  texto: string
  placeholder?: string
}

export interface GrupoPreguntasSalud {
  id: string
  label: string
  descripcion?: string
  preguntas: PreguntaSalud[]
}

// Mismo cuestionario médico que usa /var/www/bot-wss-baileys/poliza-form
// (components/afiliacion/paso-4-salud.tsx) — es la declaración jurada de salud,
// un documento con implicancia legal/de suscripción: no se recorta contenido acá.
export const GRUPOS_PREGUNTAS_GENERALES: GrupoPreguntasSalud[] = [
  {
    id: 'hospitalizacion',
    label: 'Hospitalización y Cirugías',
    descripcion: 'Internaciones clínicas, cirugías u operaciones, transfusiones de sangre, accidentes o secuelas.',
    preguntas: [
      { id: 'internacion', texto: '¿Ha sido internado/a alguna vez?', placeholder: 'Indique motivos, mes, año y centro médico...' },
      { id: 'internacion_colegiales', texto: '¿Ha sido internado/a por una obra social o mutual?', placeholder: 'Indique motivo, entidad, mes y año...' },
      { id: 'cirugia', texto: '¿Ha sido operado/a alguna vez?', placeholder: 'Indique tipo de intervención, fecha y resultado...' },
      { id: 'transfusiones', texto: '¿Ha recibido transfusiones de sangre?', placeholder: 'Indique motivo y fecha aproximada...' },
      { id: 'secuelas', texto: '¿Tiene alguna secuela de accidente o enfermedad?', placeholder: 'Indique tipo de secuela y tratamiento actual...' },
      { id: 'accidentes', texto: '¿Ha sufrido accidentes que requirieran atención médica?', placeholder: 'Indique motivo, cirugías, fecha y secuelas...' },
    ],
  },
  {
    id: 'salud_mental',
    label: 'Salud Mental',
    descripcion: 'Tratamiento psicológico o psiquiátrico, medicación indicada o internaciones por causas de salud mental.',
    preguntas: [
      { id: 'psicologico', texto: '¿Recibe o recibió tratamiento psicológico?', placeholder: 'Indique motivo, profesional y duración...' },
      { id: 'psiquiatrico', texto: '¿Recibe o recibió tratamiento psiquiátrico?', placeholder: 'Indique motivo, medicación y duración...' },
      { id: 'internacion_mental', texto: '¿Fue internado/a por causas psiquiátricas o psicológicas?', placeholder: 'Indique motivo, institución y período...' },
    ],
  },
  {
    id: 'sentidos_neurologia',
    label: 'Sentidos y Neurología',
    descripcion: 'Visión, uso de anteojos/lentes, glaucoma, problemas de audición, enfermedades neurológicas o epilepsia.',
    preguntas: [
      { id: 'auditivas', texto: '¿Tiene problemas auditivos?', placeholder: 'Indique tipo y gravedad...' },
      { id: 'vista', texto: '¿Tiene problemas de visión?', placeholder: 'Indique tipo de problema o patología...' },
      { id: 'lentes', texto: '¿Usa lentes o anteojos?', placeholder: 'Indique graduación aproximada o motivo...' },
      { id: 'glaucoma', texto: '¿Padece o padeció glaucoma?', placeholder: 'Indique tratamiento actual y controles...' },
      { id: 'neurologicas', texto: '¿Padece o padeció enfermedades neurológicas?', placeholder: 'Indique tipo de trastorno y medicación...' },
      { id: 'epilepsia', texto: '¿Padece o padeció epilepsia o convulsiones?', placeholder: 'Indique tratamiento, medicación y último episodio...' },
    ],
  },
  {
    id: 'cardio_vascular',
    label: 'Cardíaco y Vascular',
    descripcion: 'Infartos, patologías cardíacas, hipertensión o presión baja, o antecedentes de fiebre reumática.',
    preguntas: [
      { id: 'infarto', texto: '¿Tuvo algún infarto o problema cardíaco?', placeholder: 'Indique diagnóstico, fecha y tratamiento...' },
      { id: 'presion_arterial', texto: '¿Padece presión arterial alta o baja?', placeholder: 'Indique valores habituales y si toma medicación...' },
      { id: 'fiebre_reumatica', texto: '¿Padeció fiebre reumática?', placeholder: 'Indique edad, tratamiento y si quedaron secuelas...' },
    ],
  },
  {
    id: 'metabolico',
    label: 'Metabólico y Endócrino',
    descripcion: 'Diabetes, problemas de tiroides (hipo/hipertiroidismo) o pérdida significativa de peso sin causa.',
    preguntas: [
      { id: 'diabetes', texto: '¿Padece o padeció diabetes?', placeholder: 'Indique antigüedad, medicación oral, insulina o dieta...' },
      { id: 'tiroides', texto: '¿Tiene o tuvo problemas de tiroides?', placeholder: 'Indique diagnóstico (hipo/hiper, nódulos) y medicación...' },
      { id: 'perdida_peso', texto: '¿Tuvo pérdida de peso significativa sin causa aparente?', placeholder: 'Indique cantidad de kilos y período de tiempo...' },
    ],
  },
  {
    id: 'locomotor',
    label: 'Locomotor y Traumatológico',
    descripcion: 'Problemas de columna, prótesis implantadas o indicadas a futuro, deportes habituales o deportes de riesgo.',
    preguntas: [
      { id: 'columna', texto: '¿Tiene o tuvo problemas de columna?', placeholder: 'Indique afección (hernia, escoliosis, etc.) y tratamiento...' },
      { id: 'protesis', texto: '¿Tiene alguna prótesis implantada?', placeholder: 'Indique tipo de prótesis y ubicación...' },
      { id: 'indicacion_protesis', texto: '¿Tiene indicación médica para una prótesis?', placeholder: 'Indique tipo de prótesis y fecha prevista...' },
      { id: 'deporte', texto: '¿Practica algún deporte regularmente?', placeholder: 'Indique disciplina y frecuencia semanal...' },
      { id: 'deporte_riesgo', texto: '¿Practica deportes de riesgo o de alto impacto?', placeholder: 'Indique qué deporte y frecuencia...' },
    ],
  },
  {
    id: 'respiratorio',
    label: 'Respiratorio',
    descripcion: 'Asma, EPOC, bronquitis crónica, enfisema pulmonar, tuberculosis o contacto estrecho con casos.',
    preguntas: [
      { id: 'respiratorias', texto: '¿Padece o padeció enfermedades respiratorias crónicas (asma, EPOC, etc.)?', placeholder: 'Indique diagnóstico, tratamiento y medicación...' },
      { id: 'tuberculosis', texto: '¿Tuvo tuberculosis o contacto estrecho con casos de tuberculosis?', placeholder: 'Indique fecha, tratamiento o contacto...' },
    ],
  },
  {
    id: 'digestivo',
    label: 'Digestivo y Hepático',
    descripcion: 'Hepatitis, cólicos biliares o renales, infecciones urinarias recurrentes, gastritis o úlceras.',
    preguntas: [
      { id: 'hepatitis', texto: '¿Tuvo hepatitis u otra enfermedad hepática?', placeholder: 'Indique tipo (A, B, C), año y secuelas...' },
      { id: 'colicos', texto: '¿Padeció cólicos biliares o renales?', placeholder: 'Indique episodios, cirugías o tratamientos...' },
      { id: 'infecciones_urinarias', texto: '¿Padeció infecciones urinarias recurrentes?', placeholder: 'Indique frecuencia y tratamientos...' },
      { id: 'gastritis', texto: '¿Padece gastritis, úlcera u otras enfermedades digestivas?', placeholder: 'Indique diagnóstico y medicación actual...' },
    ],
  },
  {
    id: 'oncologico',
    label: 'Oncológico y Hematológico',
    descripcion: 'Tumores, quistes, cáncer, antecedentes oncológicos o enfermedades de la sangre (como anemia).',
    preguntas: [
      { id: 'tumores', texto: '¿Padeció tumores, quistes o cáncer?', placeholder: 'Indique localización, tipo, tratamiento recibido y estado actual...' },
      { id: 'anemia', texto: '¿Padeció o padece anemia u otras enfermedades de la sangre?', placeholder: 'Indique diagnóstico y tratamiento...' },
    ],
  },
  {
    id: 'infeccioso',
    label: 'Infeccioso y Sexual',
    descripcion: 'Enfermedades de transmisión sexual (ETS) o enfermedades infecciosas de gravedad (VIH, sífilis, etc.).',
    preguntas: [
      { id: 'transmision_sexual', texto: '¿Tuvo alguna enfermedad de transmisión sexual?', placeholder: 'Indique patología, fecha y tratamiento recibido...' },
      { id: 'infecciosas', texto: '¿Padeció enfermedades infecciosas graves (VIH, sífilis, etc.)?', placeholder: 'Indique diagnóstico, medicación y estado actual...' },
    ],
  },
  {
    id: 'habitos',
    label: 'Hábitos y Estilo de Vida',
    descripcion: 'Consumo de tabaco (fuma/fumó), consumo excesivo de alcohol o consumo de sustancias psicoactivas.',
    preguntas: [
      { id: 'tabaquismo', texto: '¿Fuma o fumó tabaco?', placeholder: 'Indique cantidad por día y período de tiempo...' },
      { id: 'alcoholismo', texto: '¿Consume o consumió alcohol en forma excesiva?', placeholder: 'Indique tipo de bebida y frecuencia...' },
      { id: 'drogas', texto: '¿Consumió o consume sustancias psicoactivas (drogas)?', placeholder: 'Indique sustancia, frecuencia y tratamientos...' },
    ],
  },
  {
    id: 'alergias_general',
    label: 'Medicación, Alergias y Controles',
    descripcion: 'Medicación habitual, alergias (medicamentos/alimentos), controles anuales, indicación médica actual, diagnósticos recientes (<6 meses) o discapacidad.',
    preguntas: [
      { id: 'medicacion_habitual', texto: '¿Toma medicación de forma habitual?', placeholder: 'Indique medicamentos, dosis y desde cuándo...' },
      { id: 'alergias', texto: '¿Tiene alergias (medicamentosas, alimentarias u otras)?', placeholder: 'Indique alérgenos y reacciones...' },
      { id: 'estudios_anuales', texto: '¿Realiza controles médicos anuales?', placeholder: 'Indique tipo de estudios y resultados...' },
      { id: 'indicacion_medica', texto: '¿Tiene indicación médica de realizar tratamiento actualmente?', placeholder: 'Indique tratamiento y médico tratante...' },
      { id: 'diagnostico_reciente', texto: '¿Recibió algún diagnóstico médico en los últimos 6 meses?', placeholder: 'Indique diagnóstico y fecha...' },
      { id: 'discapacidad', texto: '¿Tiene alguna discapacidad reconocida oficialmente?', placeholder: 'Indique tipo, porcentaje y CUD si posee...' },
    ],
  },
]

export const GRUPO_FEMENINO: GrupoPreguntasSalud = {
  id: 'femenino',
  label: 'Salud Femenina',
  descripcion: 'Test de embarazo reciente, síntomas gestacionales, embarazo actual o antecedentes de partos/cesáreas/abortos.',
  preguntas: [
    { id: 'test_embarazo', texto: '¿Se realizó test de embarazo recientemente?', placeholder: 'Indique resultado y fecha...' },
    { id: 'sintomas_embarazo', texto: '¿Tiene síntomas asociados al embarazo?', placeholder: 'Indique síntomas e intensidad...' },
    { id: 'embarazo_actual', texto: '¿Está embarazada actualmente?', placeholder: 'Indique semanas de gestación...' },
    { id: 'aborto', texto: '¿Tuvo abortos espontáneos o inducidos?', placeholder: 'Indique cantidad, fecha y causas...' },
    { id: 'partos', texto: '¿Tuvo partos o cesáreas?', placeholder: 'Indique cantidad y fechas...' },
  ],
}

export const COBERTURA_OPTIONS = [
  { value: 'osde', label: 'OSDE' },
  { value: 'swiss_medical', label: 'Swiss Medical' },
  { value: 'galeno', label: 'Galeno' },
  { value: 'medicus', label: 'Medicus' },
  { value: 'omint', label: 'Omint' },
  { value: 'pami', label: 'PAMI' },
  { value: 'obra_social', label: 'Obra Social' },
  { value: 'mutual', label: 'Mutual' },
  { value: 'otra', label: 'Otra' },
  { value: 'ninguna', label: 'Sin cobertura anterior' },
]

export type RespuestaItem = { respuesta: boolean | null; detalle: string }
export type CuestionarioMap = Record<string, RespuestaItem>

export function buildCuestionarioVacio(esMujer: boolean): CuestionarioMap {
  const preguntas = esMujer
    ? [...GRUPOS_PREGUNTAS_GENERALES.flatMap((g) => g.preguntas), ...GRUPO_FEMENINO.preguntas]
    : GRUPOS_PREGUNTAS_GENERALES.flatMap((g) => g.preguntas)
  // Todas arrancan sin responder (ni SÍ ni NO), igual que la DDJJ de referencia:
  // NO en la sección la completa entera; SÍ la despliega para responder cada
  // pregunta — ver PasoSalud.handleGrupoToggle.
  return Object.fromEntries(preguntas.map((p) => [p.id, { respuesta: null, detalle: '' }]))
}
