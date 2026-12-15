// ─── Endpoint público del Cober Flow ───────────────────────────────────────
//
// Lo llama la landing (autogestion.medicals.ar / afiliacion-whatsapp) para
// disparar el template de apertura por WhatsApp (business-initiated) y dejar
// la sesión del flujo lista en estado APERTURA_ENVIADA. A partir de ahí, el
// cliente responde por WhatsApp y sigue el webhook + la máquina de estados.

const coberFlow = require('../../services/coberFlow');
const FormLead = require('../../models/formLead/formModel');
const { validateRecaptcha } = require('../../services/recaptchaService');

const { normalizarNumeroWhatsApp } = FormLead;

exports.iniciar = async (req, res) => {
  try {
    const { telefono, nombre, dni, email, zona, recaptchaToken } = req.body || {};

    if (!telefono) {
      return res.status(400).json({ message: 'Falta el teléfono.', code: 'MISSING_PHONE' });
    }

    // reCAPTCHA obligatorio: cada inicio dispara un WhatsApp con costo.
    // Se puede saltear en entornos de prueba con COBER_FLOW_SKIP_RECAPTCHA=1.
    if (process.env.COBER_FLOW_SKIP_RECAPTCHA !== '1') {
      if (!recaptchaToken) {
        return res
          .status(400)
          .json({ message: 'Verificación de seguridad requerida.', code: 'RECAPTCHA_TOKEN_REQUIRED' });
      }
      const v = await validateRecaptcha(recaptchaToken, 'coberflow_iniciar', req.ip);
      if (!v.success) {
        return res
          .status(400)
          .json({ message: 'La verificación de seguridad falló. Probá de nuevo.', code: v.code || 'RECAPTCHA_FAILED' });
      }
    }

    const tel = normalizarNumeroWhatsApp(String(telefono));
    if (!tel || String(tel).replace(/\D/g, '').length < 10) {
      return res.status(400).json({ message: 'El teléfono no es válido.', code: 'INVALID_PHONE' });
    }

    await coberFlow.iniciarDesdeLanding(tel, {
      nombre: nombre ? String(nombre).slice(0, 120) : undefined,
      dni: dni ? String(dni).replace(/\D/g, '').slice(0, 10) : undefined,
      email: email ? String(email).slice(0, 120) : undefined,
      zona: zona ? String(zona).slice(0, 60) : undefined,
    });

    return res.status(200).json({
      ok: true,
      message: 'Te vamos a escribir por WhatsApp para arrancar tu cotización. Revisá tus mensajes 📲',
    });
  } catch (err) {
    console.error('[CoberFlow] /iniciar error:', err);
    return res
      .status(500)
      .json({ message: 'No pudimos iniciar la conversación. Probá de nuevo en unos minutos.', code: 'INTERNAL_ERROR' });
  }
};
