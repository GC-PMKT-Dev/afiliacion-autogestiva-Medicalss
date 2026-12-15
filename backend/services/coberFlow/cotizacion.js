// ─── Cotización real para el Cober Flow ─────────────────────────────────────
//
// Cuando el usuario elige un plan, se materializa el lead: se inserta el
// prospecto (origen "Autogestión WhatsApp", SIN autoasignar vendedor), sus
// familiares y grupo, y se corre el motor de cotización existente
// (FormLead.cotizarLead), que persiste `cotizaciones` + `cotizaciones_detalles`
// y devuelve los 4 planes. El descuento por medio de pago se aplica sólo para
// mostrar en WhatsApp (card + bifurcación); la cotización persistida queda con
// el precio de lista - aportes, que es lo que consume el formulario de póliza.

const db = require('../../config/db');
const FormLead = require('../../models/formLead/formModel');

const ORIGEN = 'Autogestión WhatsApp';

// Mapea el id de medio de pago del Cober Flow al de autogestión web
// (config/mediosPagoAutogestion.js · frontend/lib/medios-pago.ts).
// credito → debito_tarjeta · debito → debito_cbu · efvo/transf → igual.
const MEDIO_PAGO_FLOW_A_AG = {
  credito: 'debito_tarjeta',
  debito: 'debito_cbu',
  efectivo: 'efectivo',
  transferencia: 'transferencia',
};

function round2(n) {
  return Math.round(n * 100) / 100;
}

function splitNombreApellido(full) {
  const t = String(full || '').trim();
  if (!t) return { nombre: 'Sin nombre', apellido: '.' };
  const parts = t.split(/\s+/);
  if (parts.length === 1) return { nombre: parts[0], apellido: '.' };
  return { nombre: parts[0], apellido: parts.slice(1).join(' ') };
}

function mapTipoAfiliacionId(texto) {
  const lower = String(texto || '').toLowerCase();
  if (lower.includes('dependencia') || lower.includes('recibo') || lower.includes('sueldo')) return 2;
  if (lower.includes('monotribut')) return 3;
  return 1; // Particular / autónomo / default
}

/** Normaliza el vínculo libre del WhatsApp Flow a los valores que acepta FormLead. */
function mapVinculo(raw, edad) {
  const v = String(raw || '').toLowerCase();
  if (v.includes('conyuge') || v.includes('cónyuge') || v.includes('pareja') || v.includes('esposo') || v.includes('esposa')) {
    return 'pareja/conyuge';
  }
  if ((v.includes('hijo') || v.includes('hija')) && Number(edad) <= 25) return 'hijo/a';
  return 'familiar a cargo';
}

function tipoGrupoFamiliar(familiares) {
  if (!familiares || familiares.length === 0) return 'INDIVIDUAL';
  if (familiares.some((f) => f.vinculo === 'pareja/conyuge')) return 'CÓNYUGE';
  if (familiares.some((f) => f.vinculo === 'hijo/a')) return 'HIJO';
  if (familiares.some((f) => f.vinculo === 'familiar a cargo')) return 'FAMILIAR A CARGO';
  return 'INDIVIDUAL';
}

const ZONA_OK = /caba|amba|gba|buenos aires/i;

function zonaEsValida(zona) {
  return ZONA_OK.test(String(zona || ''));
}

/**
 * Crea prospecto + familiares + grupo y corre la cotización.
 * @returns {{ prospectoId:number, resultados:Array, tipoAfiliacionId:number }}
 */
async function construirYCotizar(telefono, data) {
  const { nombre, apellido } = splitNombreApellido(data.nombreApellido);
  const edadTitular = parseInt(data.edad, 10);
  if (!edadTitular || Number.isNaN(edadTitular)) {
    throw new Error('Edad del titular inválida');
  }

  const tipoAfiliacionId = mapTipoAfiliacionId(data.tipoAfiliacion);
  const sueldoBruto = data.sueldoBruto ? parseFloat(data.sueldoBruto) : null;
  const catMono = data.categoriaMonotributo || null;
  const localidad = String(data.zona || 'CABA').slice(0, 100);
  const comentario =
    `Lead generado por Cober Flow (WhatsApp autogestivo). ` +
    `Medio de pago declarado: ${data.medioPago || 's/d'}. ` +
    `Descuento comprometido por medio de pago: ${data.descuentoPorcentaje || 0}%.`;

  const [ins] = await db.query(
    `INSERT INTO prospectos
       (nombre, apellido, dni, edad, tipo_afiliacion_id, sueldo_bruto, categoria_monotributo,
        numero_contacto, correo, localidad, origen, estado, comentario,
        whatsapp_opt_in, whatsapp_opt_in_fecha)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Lead', ?, 1, NOW())`,
    [
      nombre,
      apellido,
      data.dni || null,
      edadTitular,
      tipoAfiliacionId,
      tipoAfiliacionId === 2 ? sueldoBruto : null,
      tipoAfiliacionId === 3 ? catMono : null,
      telefono,
      data.email || null,
      localidad,
      ORIGEN,
      comentario,
    ]
  );
  const prospectoId = ins.insertId;

  // ─── Familiares (solo grupo familiar) ─────────────────────────────────────
  const familiaresIn = Array.isArray(data.integrantes) ? data.integrantes : [];
  const familiaresNorm = [];
  let idx = 2;
  for (const integ of familiaresIn) {
    const edad = parseInt(integ.edad, 10);
    if (!edad || Number.isNaN(edad)) {
      idx += 1;
      continue;
    }
    const vinculo = mapVinculo(integ.vinculo, edad);
    const familiar = {
      vinculo,
      nombre: `Integrante ${idx}`,
      edad,
      // pareja hereda tipo de afiliación del titular; hijos/familiares = Particular
      tipo_afiliacion_id: vinculo === 'pareja/conyuge' ? tipoAfiliacionId : 1,
      sueldo_bruto: vinculo === 'pareja/conyuge' && tipoAfiliacionId === 2 ? sueldoBruto : null,
      categoria_monotributo: vinculo === 'pareja/conyuge' && tipoAfiliacionId === 3 ? catMono : null,
    };
    try {
      await FormLead.addFamiliar(prospectoId, familiar);
      familiaresNorm.push(familiar);
    } catch (err) {
      console.error(`[CoberFlow] Familiar ${idx} descartado (${vinculo}, ${edad}):`, err.message);
    }
    idx += 1;
  }

  await FormLead.guardarGrupoFamiliar(prospectoId, tipoGrupoFamiliar(familiaresNorm));

  const resultados = await FormLead.cotizarLead(prospectoId);

  // Persistir el medio de pago del flujo en las cotizaciones — MISMO mecanismo
  // que ClienteModel.cotizar (autogestión web): mapea el id del flujo al de
  // autogestión, aplica el descuento al total_final y guarda medio_pago /
  // descuento_medio_pago. Así el formulario de póliza prefilla "Forma de pago"
  // (page.tsx: forma_pago = cot.medio_pago) y el precio ya viene con descuento.
  const medioPagoAg = MEDIO_PAGO_FLOW_A_AG[data.medioPago];
  if (medioPagoAg) {
    const { descuentoDeMedioPago } = require('../../config/mediosPagoAutogestion');
    const descuento = await descuentoDeMedioPago(medioPagoAg); // % de la promo vinculada en la DB
    await db.query(
      `UPDATE cotizaciones
         SET total_final = ROUND(total_final * (1 - ?), 2),
             medio_pago = ?, descuento_medio_pago = ?
       WHERE prospecto_id = ?`,
      [descuento, medioPagoAg, descuento, prospectoId]
    );
  }

  return { prospectoId, resultados, tipoAfiliacionId };
}

/**
 * A partir de un plan cotizado (resultado de cotizarLead) calcula el precio con
 * el descuento por medio de pago y arma el desglose para la card.
 */
function aplicarDescuentoMedioPago(planCotizado, descuentoPct, medioPagoLabel) {
  const valorLista = round2(planCotizado.total_bruto);

  // Ningún descuento puede superar el valor de lista. El aporte de obra social
  // (Ley 19032) puede calcularse más grande que el plan si el sueldo es alto,
  // pero a efectos de la cotización se topea en el valor de lista → neto 0.
  const aportes = Math.max(0, Math.min(round2(planCotizado.total_descuento_aporte), valorLista));
  const base = round2(valorLista - aportes); // siempre >= 0

  const precioFinal =
    descuentoPct > 0 ? Math.max(0, round2(base * (1 - descuentoPct / 100))) : base;

  const bonificaciones = [];
  if (descuentoPct > 0 && base > 0) {
    bonificaciones.push({
      descripcion: medioPagoLabel,
      porcentaje: descuentoPct,
      monto: round2(base - precioFinal),
    });
  }

  return {
    precioFinal,
    breakdown: { valorLista, aportes, bonificaciones },
  };
}

module.exports = { construirYCotizar, aplicarDescuentoMedioPago, zonaEsValida, round2 };
