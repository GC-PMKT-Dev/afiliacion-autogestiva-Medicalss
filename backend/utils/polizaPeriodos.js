// Reglas de período compartidas por el PDF de la póliza y la exportación a Google Sheets.

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
               'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

// Vigencia { anio, mes (1-12) }: usa mes_ingreso si está; si no, desde la fecha de solicitud
// (día 1-13 → mismo mes, día 14-31 → mes siguiente).
// La póliza usa este mismo mes como Mes de ingreso (y como Próximo período si no se cargó uno).
function calcularVigencia(datosPersonales = {}, poliza = {}) {
  const mesIngreso = (datosPersonales.mes_ingreso || '').toString().match(/^(\d{4})-(\d{2})/);
  if (mesIngreso) return { anio: parseInt(mesIngreso[1]), mes: parseInt(mesIngreso[2]) };

  const fechaSolicitud = datosPersonales.fecha_solicitud ||
                         poliza.solicitud_afiliacion?.fecha_solicitud ||
                         poliza.created_at ||
                         new Date().toISOString().split('T')[0];
  const partes = fechaSolicitud.toString().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!partes) {
    const now = new Date();
    return { anio: now.getFullYear(), mes: now.getMonth() + 1 };
  }
  let anio = parseInt(partes[1]);
  let mes = parseInt(partes[2]);
  if (parseInt(partes[3]) >= 14) {
    mes += 1;
    if (mes > 12) { mes = 1; anio += 1; }
  }
  return { anio, mes };
}

// Próximo período a abonar: el que cargó el backoffice (YYYY-MM o YYYY-MM-DD) o, si no hay, la vigencia.
function calcularProximoPeriodo(datosPersonales = {}, vigencia) {
  const cargado = (datosPersonales.proximo_periodo_abonar || '').toString().match(/^(\d{4})-(\d{2})/);
  return cargado ? { anio: parseInt(cargado[1]), mes: parseInt(cargado[2]) } : vigencia;
}

// "Octubre 2026"
function nombrePeriodo({ anio, mes }) {
  const nombre = MESES[mes - 1];
  return `${nombre.charAt(0).toUpperCase()}${nombre.slice(1)} ${anio}`;
}

// Desregulados (con recibo de sueldo = 2, monotributista = 3) derivan aportes a OSDEPYM; el resto va vacío.
function obraSocialPoliza(detalles = []) {
  return (detalles || []).some(d => [2, 3].includes(Number(d.tipo_afiliacion_id))) ? 'OSDEPYM' : '';
}

module.exports = { MESES, calcularVigencia, calcularProximoPeriodo, nombrePeriodo, obraSocialPoliza };
