// Términos y Condiciones de la afiliación online (/autogestion/terminos).
//
// Texto extraído del formato de póliza vigente (polizaPDFController →
// generarHTMLProfesionalParaPDF): hoja "Condiciones Generales de Afiliación",
// hoja "Declaración Jurada Final" y la leyenda de firma electrónica. Si legales
// actualiza el texto de la póliza, actualizarlo también acá (y subir `version`).
//
// Estructura en bloques de texto plano (no HTML) para que el frontend lo
// renderice sin dangerouslySetInnerHTML:
//   { tipo: 'p', texto, destacado? }  → párrafo; `destacado` va en negrita al inicio
//   { tipo: 'h', texto }               → subtítulo
//   { tipo: 'ul', titulo?, items }     → lista

const TERMINOS_CONDICIONES = {
  version: '2026-09',
  titulo: 'Términos y Condiciones de la afiliación',
  secciones: [
    {
      id: 'condiciones-generales',
      titulo: 'Condiciones generales de afiliación',
      bloques: [
        {
          tipo: 'p',
          destacado: 'Las condiciones generales de afiliación que aquí se detallan son las más importantes del Contrato General de Afiliación',
          texto: 'a efectos que el afiliado pueda tener un resumen disponible y transparente de las condiciones centrales que rigen su cobertura. Esto es sin perjuicio del contenido completo del Contrato General de Afiliación (o reglamento general de afiliación) que ha sido entregado al afiliado y complementa este resumen.',
        },
        {
          tipo: 'p',
          texto: 'Estas normas son comunes a todos los planes de LA PREPAGA y se complementan y/o modifican con las condiciones particulares de cada plan en su respectiva "Tabla de Beneficios y Anexos". LA PREPAGA ofrece planes de cobertura médico asistencial para brindar un servicio eficiente. El asociado recibe una credencial personal e intransferible para acceder a los servicios contratados de su plan, ya sea a través de los profesionales y centros de la cartilla o por reintegro de gastos, dependiendo del plan.',
        },
        {
          tipo: 'p',
          texto: 'Durante el periodo de afiliación, las prestaciones solicitadas deben ajustarse a lo establecido en el Reglamento General, la Tabla de Beneficios, las normativas de cada plan y la Cartilla de Prestadores. Las prestaciones no incluidas en la Tabla de Beneficios que excedan el Programa Médico Obligatorio (PMO) serán a cargo del asociado. En caso de ser cubiertas por LA PREPAGA, requerirán autorización y derivación exclusiva de esta, asegurando la prestación en los prestadores contratados.',
        },
        { tipo: 'h', texto: 'Coberturas del Sistema Cerrado' },
        {
          tipo: 'p',
          texto: 'Es un sistema en el que el afiliado es atendido integralmente por los prestadores de la Cartilla Médica y boletines informativos. Las recetas para medicamentos deben ser de médicos de la Cartilla de Prestadores. Este sistema no admite reintegros, salvo autorización previa de la auditoría médica. Las prestaciones se brindan a través de un Sistema Cerrado mediante la contratación de Planes Superadores.',
        },
        { tipo: 'h', texto: 'Sistema de Atención Directa' },
        {
          tipo: 'p',
          texto: 'Este sistema se aplica cuando la naturaleza de la enfermedad requiere tratamientos, diagnósticos y medicaciones con normas especiales. Para enfermedades oncológicas, diabetes, VIH, discapacidad, alto costo, o trasplantes que requieran insumos y prótesis de gran impacto, el afiliado debe contactar a LA PREPAGA para recibir asesoramiento.',
        },
        { tipo: 'h', texto: 'Segunda opinión médica e interconsulta multidisciplinaria' },
        {
          tipo: 'p',
          texto: 'LA PREPAGA se reserva el derecho de organizar una segunda opinión médica con profesionales de su selección cuando la auditoría médica lo considere necesario. Si el afiliado no asiste o rechaza la segunda opinión, se considerará que decidió atenderse fuera del sistema de cobertura a su cargo.',
        },
        { tipo: 'h', texto: 'Internaciones' },
        {
          tipo: 'p',
          texto: 'Toda internación programada debe ser solicitada por un médico o institución de cartilla y autorizada por LA PREPAGA antes de la fecha prevista. LA PREPAGA puede solicitar documentación adicional y la asignación del centro de internación y el tipo de habitación (individual o compartida) dependerá de la disponibilidad.',
        },
        { tipo: 'h', texto: 'Cambios de plan' },
        {
          tipo: 'p',
          texto: 'El asociado puede solicitar un cambio de plan, el cual está sujeto a la aprobación de LA PREPAGA. Los cambios solo se aceptarán si no existen saldos pendientes. Quienes modifiquen sus planes estarán sujetos a los tiempos de espera, exclusiones y limitaciones del nuevo plan.',
        },
        { tipo: 'h', texto: 'Enfermedades Preexistentes' },
        {
          tipo: 'p',
          texto: 'LA PREPAGA solo cubre enfermedades preexistentes si fueron declaradas y aceptadas por la prepaga. En este caso, se determinará una cuota diferencial. Es obligación del interesado declarar si algún miembro del grupo familiar tiene una enfermedad que pueda requerir estudios o tratamientos.',
        },
        { tipo: 'h', texto: 'Precio y pago de los servicios' },
        {
          tipo: 'p',
          destacado: 'Las cuotas se abonan de forma adelantada del 1 al 10 de cada mes.',
          texto: 'La falta de pago de una cuota implica morosidad y autoriza a LA PREPAGA a limitar las prestaciones al Sistema de Cobertura Cerrado y de Atención Directa, según el PMO, sin previa intimación.',
        },
        { tipo: 'h', texto: 'Categorías y cambios de categoría' },
        {
          tipo: 'p',
          texto: 'LA PREPAGA puede modificar el valor de las cuotas con previa autorización de la Superintendencia de Servicios de Salud. La modificación se informará con al menos 30 días de anticipación, y el afiliado puede rescindir el contrato sin cargo si no la acepta. Los valores de las cuotas también pueden modificarse según la cantidad y la edad de los integrantes del grupo, con cambios de categoría a los 21, 31, 41, 51 y 61 años.',
        },
        { tipo: 'h', texto: 'Renuncia o cancelación del servicio' },
        {
          tipo: 'p',
          texto: 'El asociado puede renunciar en cualquier momento y por cualquier motivo, lo que implica la desvinculación de todo el grupo familiar. La renuncia suspende todos los beneficios y coberturas y requiere la devolución de las credenciales. Para renunciar, se deben haber abonado las cuotas del mes en curso, los meses anteriores y no tener deudas.',
        },
        {
          tipo: 'ul',
          titulo: 'LA PREPAGA puede cancelar la afiliación con causa justificada, como:',
          items: [
            'Trato ofensivo al personal o profesionales.',
            'Uso de la credencial en mora.',
            'Permitir a terceros usar la credencial o requerir servicios para no asociados.',
            'Falsedad o fraude en la Declaración Jurada de Salud.',
            'Falta de pago por tres meses consecutivos.',
          ],
        },
        { tipo: 'h', texto: 'Afiliaciones corporativas y Cartilla Médica' },
        {
          tipo: 'p',
          texto: 'Cualquier modificación en las condiciones de trabajo del afiliado titular obligatorio debe ser informada a LA PREPAGA. El afiliado puede solicitar la continuidad de la afiliación dentro de los 60 días corridos de finalizado el contrato corporativo. LA PREPAGA puede modificar el listado de prestadores siempre que el contenido de la cobertura no se altere y el menú prestacional se mantenga disponible.',
        },
      ],
    },
    {
      id: 'declaracion-jurada',
      titulo: 'Declaración jurada',
      bloques: [
        {
          tipo: 'ul',
          titulo: 'Declaro bajo juramento que:',
          items: [
            'Entendí cada una de las preguntas y contesté con absoluta verdad.',
            'No omití información ni falseé su contenido.',
            'Entiendo y Acepto que de resultar falsa, omitir o responder con inexactitud, deliberadamente o no sobre mis antecedentes de salud, se invalidará mi condición de afiliado, como las de mi grupo familiar, por lo que respondo con absoluta responsabilidad y titularidad.',
            'Asumo mi responsabilidad por el contenido de las respuestas brindadas, tanto por mí como las de mi grupo de integrantes.',
            'Declaro haberme explicado que la presente acompaña la solicitud de afiliación y que la aprobación de esta última queda sujeta al análisis y dictamen de la Auditoría Médica.',
            'De dejarse espacios en blanco o casilleros sin completar, estos se tomarán como que fueron respondidos negativamente.',
          ],
        },
      ],
    },
    {
      id: 'firma-electronica',
      titulo: 'Firma electrónica',
      bloques: [
        {
          tipo: 'p',
          texto: 'La firma electrónica que el Socio/usuario otorgue en el presente documento digital implica autenticidad, consentimiento y conformidad con la integridad del contenido afiliatorio por su parte; siendo parte integrante de la Solicitud de ingreso digital pertinente la información que el Socio/usuario brinde respecto de los antecedentes de salud propios y de sus familiares a cargo, al completar la correspondiente declaración jurada.',
        },
        {
          tipo: 'p',
          texto: 'Al realizar el socio/usuario dicha firma digital toma conocimiento que la misma se presume como perteneciente al titular que la emite: el socio/usuario firmante, reconociendo en consecuencia su absoluta veracidad implicando ello voluntad respecto a lo establecido en el documento firmado. Ello, de acuerdo a la Ley 25.506 vigente, y normativa complementaria.',
        },
      ],
    },
  ],
};

module.exports = { TERMINOS_CONDICIONES };
