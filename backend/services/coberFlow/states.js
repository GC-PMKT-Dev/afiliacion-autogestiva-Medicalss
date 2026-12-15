// ─── Estados del Cober Flow (venta autogestiva por WhatsApp) ──────────────────
//
// Port CommonJS del bot original (bot-wss-baileys/poliza-form/src/bot/flow.states.ts),
// simplificado para esta unidad de negocio:
//   - sin paso de "descuento adicional 25%" (el descuento normal ya es 20%)
//   - la cotización se calcula y persiste contra la DB de venta-autogestiva
//     (FormLead.cotizarLead) cuando el usuario elige un plan.

const STATES = {
  START: 'START',
  APERTURA_ENVIADA: 'COBER_FLOW_APERTURA_ENVIADA',
  TITULAR_ENVIADO: 'COBER_FLOW_TITULAR_ENVIADO',
  GRUPO_ENVIADO: 'COBER_FLOW_GRUPO_ENVIADO',
  MEDIO_PAGO_ENVIADO: 'COBER_FLOW_MEDIO_PAGO_ENVIADO',
  PLANES_COMPARTIDOS: 'COBER_FLOW_PLANES_COMPARTIDOS',
  PLANES_OFRECIDOS: 'COBER_FLOW_PLANES_OFRECIDOS',
  PLAN_SELECCIONADO: 'COBER_FLOW_PLAN_SELECCIONADO',
  BIFURCACION_ENVIADA: 'COBER_FLOW_BIFURCACION_ENVIADA',
  FINALIZADO_WHATSAPP: 'COBER_FLOW_FINALIZADO_WHATSAPP',
  DERIVADO: 'COBER_FLOW_DERIVADO',
};

// Estados en los que una nueva llegada de mensaje NO debe re-enrutar al flujo
// (se ignora salvo que sea el trigger explícito).
const TERMINAL_STATES = new Set([STATES.FINALIZADO_WHATSAPP, STATES.DERIVADO]);

const PLANES = ['MD150', 'MD250', 'MD350', 'MD450'];

// plan_id reales en cober360-venta-autogestiva.planes
const PLAN_IDS = { MD150: 5, MD250: 6, MD350: 7, MD450: 8 };

// tipo_afiliacion_id: 1 Particular/autónomo · 2 Con recibo de sueldo · 3 Monotributista
// tipo_familia_id:    1 INDIVIDUAL · 2 MATRIMONIO · 3 HIJO · 4 FAMILIAR A CARGO

module.exports = { STATES, TERMINAL_STATES, PLANES, PLAN_IDS };
