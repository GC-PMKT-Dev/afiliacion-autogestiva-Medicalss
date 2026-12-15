const twilio = require('twilio');
const axios = require('axios');

// Servicio de WhatsApp AISLADO, exclusivo para el envío de códigos OTP de la
// landing de autogestión. Usa una cuenta/número remitente completamente separados
// de backend/services/whatsappService.js (cotizaciones/pólizas/contacto).
//
// Proveedor seleccionable por env WHATSAPP_OTP_PROVIDER:
//   - "twilio" (default): Content Template vía cuenta TWILIO_OTP_*.
//   - "meta": WhatsApp Cloud API directo (sin markup Twilio). Requiere
//       META_WHATSAPP_TOKEN, META_WHATSAPP_PHONE_NUMBER_ID,
//       META_WHATSAPP_OTP_TEMPLATE, META_WHATSAPP_OTP_LANG (p. ej. "es_AR"),
//       y opcional META_WHATSAPP_OTP_URL_BUTTON="true" si el template de
//       autenticación tiene botón URL para el deep link.
const META_GRAPH_VERSION = 'v21.0';

function normalizarNumeroAR(telefono) {
  let n = String(telefono).replace(/[^0-9]/g, '');
  if (!n || n.length < 8) throw new Error('Número de teléfono inválido o muy corto');
  // Agregar código de país + 9 de móvil (Argentina), igual que whatsappService.js.
  if (!n.startsWith('54')) {
    n = n.startsWith('9') ? '54' + n : '549' + n;
  } else if (!n.startsWith('549')) {
    n = '549' + n.slice(2);
  }
  return n; // sin "+"
}

class WhatsAppOtpService {
  constructor() {
    this.provider = (process.env.WHATSAPP_OTP_PROVIDER || 'twilio').toLowerCase();

    if (this.provider === 'meta') {
      this.metaToken = process.env.META_WHATSAPP_TOKEN;
      this.metaPhoneId = process.env.META_WHATSAPP_PHONE_NUMBER_ID;
      this.metaTemplate = process.env.META_WHATSAPP_OTP_TEMPLATE;
      this.metaLang = process.env.META_WHATSAPP_OTP_LANG || 'es_AR';
      this.isConfigured = Boolean(this.metaToken && this.metaPhoneId && this.metaTemplate);
      if (!this.isConfigured) {
        console.warn('⚠️  WhatsApp OTP (Meta) sin configurar: falta META_WHATSAPP_TOKEN / PHONE_NUMBER_ID / OTP_TEMPLATE.');
      } else {
        console.log('✅ Servicio de WhatsApp OTP configurado (proveedor: Meta Cloud API)');
      }
      return;
    }

    // Twilio (default)
    this.accountSid = process.env.TWILIO_OTP_ACCOUNT_SID;
    this.authToken = process.env.TWILIO_OTP_AUTH_TOKEN;
    this.whatsappNumber = process.env.TWILIO_OTP_WHATSAPP_NUMBER;

    if (!this.accountSid || !this.authToken || !this.whatsappNumber) {
      console.warn('⚠️  Credenciales de Twilio (OTP) no configuradas. El envío de códigos por WhatsApp no estará disponible.');
      this.isConfigured = false;
      return;
    }
    if (!this.accountSid.startsWith('AC')) {
      console.error('❌ Account SID de Twilio (OTP) debe comenzar con "AC"');
      this.isConfigured = false;
      return;
    }
    try {
      this.client = twilio(this.accountSid, this.authToken);
      this.isConfigured = true;
      console.log('✅ Servicio de WhatsApp OTP configurado (proveedor: Twilio)');
    } catch (error) {
      console.error('❌ Error inicializando cliente de Twilio (OTP):', error);
      this.isConfigured = false;
    }
  }

  /**
   * Envía el código OTP por WhatsApp.
   * @param {string} telefono
   * @param {string} templateSid  contentSid de Twilio (ignorado si provider=meta)
   * @param {string} codigo
   * @param {object} [opciones]
   * @param {string} [opciones.urlVerificacion] deep link para retomar la
   *   verificación en el teléfono. En Twilio se manda como variable extra si
   *   WHATSAPP_OTP_TEMPLATE_URL_VAR está seteado; en Meta si el template tiene
   *   botón URL (META_WHATSAPP_OTP_URL_BUTTON="true").
   */
  async enviarCodigo(telefono, templateSid, codigo, opciones = {}) {
    if (!this.isConfigured) {
      throw new Error('Servicio de WhatsApp (OTP) no configurado correctamente');
    }
    const numero = normalizarNumeroAR(telefono);
    return this.provider === 'meta'
      ? this._enviarMeta(numero, codigo, opciones)
      : this._enviarTwilio(numero, templateSid, codigo, opciones);
  }

  async _enviarTwilio(numero, templateSid, codigo, opciones) {
    const contentVariables = { 1: codigo };
    const urlVarIndex = process.env.WHATSAPP_OTP_TEMPLATE_URL_VAR;
    if (urlVarIndex && opciones.urlVerificacion) {
      contentVariables[urlVarIndex] = opciones.urlVerificacion;
    }
    const message = await this.client.messages.create({
      from: `whatsapp:${this.whatsappNumber}`,
      to: `whatsapp:+${numero}`,
      contentSid: templateSid,
      contentVariables: JSON.stringify(contentVariables),
    });
    console.log(`✅ WhatsApp OTP enviado (Twilio). SID: ${message.sid}`);
    return { success: true, sid: message.sid };
  }

  async _enviarMeta(numero, codigo, opciones) {
    const components = [
      { type: 'body', parameters: [{ type: 'text', text: String(codigo) }] },
    ];
    if (process.env.META_WHATSAPP_OTP_URL_BUTTON === 'true') {
      // Botón "copiar código" de los templates de Authentication: toma el código.
      components.push({
        type: 'button',
        sub_type: 'url',
        index: '0',
        parameters: [{ type: 'text', text: opciones.urlVerificacion ? String(opciones.urlVerificacion) : String(codigo) }],
      });
    }

    const { data } = await axios.post(
      `https://graph.facebook.com/${META_GRAPH_VERSION}/${this.metaPhoneId}/messages`,
      {
        messaging_product: 'whatsapp',
        to: numero,
        type: 'template',
        template: {
          name: this.metaTemplate,
          language: { code: this.metaLang },
          components,
        },
      },
      { headers: { Authorization: `Bearer ${this.metaToken}` }, timeout: 15000 },
    );

    const sid = data?.messages?.[0]?.id;
    console.log(`✅ WhatsApp OTP enviado (Meta). ID: ${sid}`);
    return { success: true, sid };
  }
}

module.exports = new WhatsAppOtpService();
