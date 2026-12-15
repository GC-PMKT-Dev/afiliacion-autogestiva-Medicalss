// ─── Job de barrido del Cober Flow ─────────────────────────────────────────
//
// Cada 30s: dispara la lista de planes para las sesiones cuya espera de 2-3 min
// venció (reemplazo del setTimeout del bot original, que no sobrevivía a un
// reinicio del contenedor) y purga sesiones abandonadas / terminadas.

const cron = require('node-cron');
const coberFlow = require('../services/coberFlow');

let corriendo = false;
let task = null;

async function tick() {
  if (corriendo) return; // evita solapamiento si un barrido tarda
  corriendo = true;
  try {
    await coberFlow.runSweep();
  } catch (err) {
    console.error('[CoberFlowSweep] error en el barrido:', err.message);
  } finally {
    corriendo = false;
  }
}

function iniciar() {
  if (task) return;
  // 6 campos: cada 30 segundos
  task = cron.schedule('*/30 * * * * *', tick);
  console.log('✅ Job de Cober Flow (sweep) iniciado — cada 30s');
}

function detener() {
  if (task) {
    task.stop();
    task = null;
  }
}

module.exports = { iniciar, detener };
