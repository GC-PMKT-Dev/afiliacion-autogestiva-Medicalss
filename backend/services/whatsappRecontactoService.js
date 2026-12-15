const twilio = require('twilio');

// Servicio de WhatsApp AISLADO, exclusivo para el módulo de "Recontactar" del
// backoffice de prospectos y su bandeja de conversaciones asociada. Usa una
// cuenta/número remitente completamente separados de whatsappService.js
// (cotización/póliza/contacto automático) y de whatsappOtpService.js (Cober
// Flow / OTP de la landing) — ver TWILIO_RECONTACTO_* en backend/.env.
//
// PENDIENTE (2026-09-16): todavía no existe el número de WhatsApp ni la
// cuenta de Twilio para este módulo. Mientras TWILIO_RECONTACTO_* no esté
// configurado, isConfigured queda en false y enviar() devuelve un resultado
// success:false explicativo en vez de tirar una excepción sin sentido — así
// el resto del flujo (crear conversación, guardar el mensaje en estado
// "fallido", loguear la acción) se puede probar de punta a punta ya mismo.
//
// El primer mensaje de un recontacto es una conversación "business-initiated"
// (el prospecto no escribió en las últimas 24hs), así que WhatsApp exige un
// Content Template pre-aprobado — no se puede mandar texto libre. Por eso
// enviarRecontacto() usa contentSid si TWILIO_RECONTACTO_TEMPLATE_SID está
// configurado. Si todavía no hay template aprobado, cae a texto libre como
// mejor esfuerzo (sólo funcionará si el prospecto escribió hace menos de 24hs).

// Texto del Content Template aprobado en Meta (TWILIO_RECONTACTO_TEMPLATE_SID),
// para dejar guardado en `recontacto_mensajes` lo que el prospecto recibió
// realmente — Twilio no devuelve el texto renderizado del template, sólo el SID.
function textoTemplateRecontacto(nombre) {
  return `¡Hola, ${nombre || ''}! 👋

Te escribimos desde el equipo de atención al cliente. Vimos que iniciaste el proceso de afiliación para contratar tu plan de medicina prepaga, pero no llegaste a completarlo.

¿Necesitás asesoramiento personalizado?  Podemos resolver tus dudas y/o consultas en este chat.

Estamos a disposición para lo que necesites.

Saludos cordiales,
Equipo de Soporte y Afiliaciones

Atención al Cliente`;
}

// Plantillas por paso abandonado del alta (doc «Requerimientos autogestiva»).
// Cada una tiene su Content Template aprobado en Meta, con el SID en backend/.env
// (variable {{1}} = nombre). Sin SID se manda como texto libre: sólo llega si la
// persona escribió en las últimas 24 h (regla de WhatsApp).
const PLANTILLAS_PASO = {
  datos_personales: {
    titulo: 'Datos personales',
    env: 'TWILIO_RECONTACTO_TEMPLATE_DATOS',
    texto: (nombre) => `¡Hola, ${nombre || ''}! 👋

Te escribimos desde el equipo de Atención al Cliente de Medical’s. Vimos que comenzaste tu proceso de afiliación, pero te quedaron algunos datos pendientes para continuar.

Si tuviste alguna duda o dificultad al completar tus datos personales o validar tu número de WhatsApp, podemos ayudarte por este chat.

¡Estamos para acompañarte en lo que necesites!

Saludos,
Atención al Cliente`,
  },
  cotizacion: {
    titulo: 'Cotización',
    env: 'TWILIO_RECONTACTO_TEMPLATE_COTIZACION',
    texto: (nombre) => `¡Hola, ${nombre || ''}! 👋

Te escribimos desde el equipo de Atención al Cliente de Medical’s. Vimos que comenzaste a consultar nuestros planes de salud, pero no llegaste a completar tu cotización.

Podés conocer los planes disponibles para vos, consultar sus precios y ver las promociones vigentes para elegir la opción que mejor se adapte a tus necesidades.

Si necesitás ayuda para avanzar o tenés alguna consulta, estamos a disposición por este chat.

¡Nos encantaría ayudarte a encontrar tu plan ideal!

Saludos,
Atención al Cliente`,
  },
  ddjj: {
    titulo: 'DDJJ y documentación',
    env: 'TWILIO_RECONTACTO_TEMPLATE_DDJJ',
    texto: (nombre) => `¡Hola, ${nombre || ''}! 👋

Te escribimos desde el equipo de Atención al Cliente de Medical’s. Vimos que avanzaste con tu afiliación, pero quedó pendiente completar la declaración jurada de salud y la documentación necesaria para continuar.

Si tenés dudas sobre cómo completar los datos, responder las preguntas o adjuntar la documentación solicitada, podemos orientarte por este chat.

Estamos para acompañarte y ayudarte a avanzar con tu afiliación.

Saludos,
Atención al Cliente`,
  },
  pago: {
    titulo: 'Pago',
    env: 'TWILIO_RECONTACTO_TEMPLATE_PAGO',
    texto: (nombre) => `¡Hola, ${nombre || ''}! 👋

Te escribimos desde el equipo de Atención al Cliente de Medical’s. Vimos que avanzaste con tu proceso de afiliación, pero está pendiente de pago.

Si tuviste alguna dificultad para completar el pago o necesitás ayuda para continuar, podés escribirnos por este chat y te orientamos.

¡Estamos para ayudarte a completar tu afiliación!

Saludos,
Atención al Cliente`,
  },
};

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

class WhatsAppRecontactoService {
  constructor() {
    this.accountSid = process.env.TWILIO_RECONTACTO_ACCOUNT_SID;
    this.authToken = process.env.TWILIO_RECONTACTO_AUTH_TOKEN;
    this.whatsappNumber = process.env.TWILIO_RECONTACTO_WHATSAPP_NUMBER;
    this.templateSid = process.env.TWILIO_RECONTACTO_TEMPLATE_SID || null;

    if (!this.accountSid || !this.authToken || !this.whatsappNumber) {
      console.warn('⚠️  Credenciales de Twilio (Recontacto) no configuradas todavía. El envío quedará en estado "fallido" hasta que se carguen TWILIO_RECONTACTO_*.');
      this.isConfigured = false;
      return;
    }
    if (!this.accountSid.startsWith('AC')) {
      console.error('❌ Account SID de Twilio (Recontacto) debe comenzar con "AC"');
      this.isConfigured = false;
      return;
    }
    try {
      this.client = twilio(this.accountSid, this.authToken);
      this.isConfigured = true;
      console.log('✅ Servicio de WhatsApp (Recontacto) configurado correctamente');
    } catch (error) {
      console.error('❌ Error inicializando cliente de Twilio (Recontacto):', error);
      this.isConfigured = false;
    }
  }

  isServiceAvailable() {
    return this.isConfigured;
  }

  normalizarTelefono(telefono) {
    return normalizarNumeroAR(telefono);
  }

  /**
   * Envía el mensaje de recontacto (primer contacto / fuera de la ventana de
   * 24hs). Usa el Content Template aprobado si está configurado.
   * @param {string} telefono
   * @param {{ nombre?: string, mensaje?: string, plantilla?: string }} datos
   *   `nombre` alimenta la variable {{1}} del template.
   *   `mensaje` se usa como texto libre sólo si no hay template configurado.
   *   `plantilla`: clave de PLANTILLAS_PASO (paso abandonado). Usa su propio
   *   template; sin SID configurado, manda su texto como texto libre.
   */
  async enviarRecontacto(telefono, { nombre, mensaje, plantilla } = {}) {
    if (!this.isConfigured) {
      return { success: false, error: 'Servicio de WhatsApp (Recontacto) no configurado: faltan las credenciales de Twilio.' };
    }
    let numero;
    try {
      numero = normalizarNumeroAR(telefono);
    } catch (error) {
      return { success: false, error: error.message };
    }

    const paso = plantilla ? PLANTILLAS_PASO[plantilla] : null;
    const templateSid = paso ? process.env[paso.env] || null : this.templateSid;
    const textoLibre = paso
      ? paso.texto(nombre)
      : mensaje || `Hola${nombre ? ` ${nombre}` : ''}, te escribimos de COBER para retomar contacto. ¿Seguís interesado/a en tu plan de salud?`;
    // Lo que realmente le llega al prospecto: el template renderizado si hay uno
    // configurado (es lo que se manda), o el texto libre si no (fallback sin template).
    const mensajeEnviado = paso ? paso.texto(nombre) : templateSid ? textoTemplateRecontacto(nombre) : textoLibre;

    try {
      const payload = {
        from: `whatsapp:${this.whatsappNumber}`,
        to: `whatsapp:+${numero}`,
        statusCallback: `${process.env.BASE_URL}/api/webhooks/whatsapp-recontacto-status`,
      };

      if (templateSid) {
        payload.contentSid = templateSid;
        payload.contentVariables = JSON.stringify({ 1: nombre || '' });
      } else {
        payload.body = textoLibre;
      }

      const message = await this.client.messages.create(payload);
      console.log(`✅ WhatsApp de recontacto enviado. SID: ${message.sid}`);
      return { success: true, sid: message.sid, mensajeEnviado };
    } catch (error) {
      console.error('❌ Error enviando WhatsApp de recontacto:', error);
      return { success: false, error: this._mensajeError(error), mensajeEnviado };
    }
  }

  /** Mensaje de texto libre — sólo válido dentro de la ventana de 24hs (el prospecto ya respondió). */
  async enviarMensajeLibre(telefono, mensaje) {
    if (!this.isConfigured) {
      return { success: false, error: 'Servicio de WhatsApp (Recontacto) no configurado: faltan las credenciales de Twilio.' };
    }
    let numero;
    try {
      numero = normalizarNumeroAR(telefono);
    } catch (error) {
      return { success: false, error: error.message };
    }

    try {
      const message = await this.client.messages.create({
        from: `whatsapp:${this.whatsappNumber}`,
        to: `whatsapp:+${numero}`,
        body: mensaje,
        statusCallback: `${process.env.BASE_URL}/api/webhooks/whatsapp-recontacto-status`,
      });
      return { success: true, sid: message.sid };
    } catch (error) {
      console.error('❌ Error enviando WhatsApp libre (Recontacto):', error);
      return { success: false, error: this._mensajeError(error) };
    }
  }

  _mensajeError(error) {
    if (error.code === 21211) return 'Número de teléfono inválido';
    if (error.code === 21408) return 'No se puede enviar a este número de WhatsApp';
    if (error.code === 21614) return 'Número de WhatsApp no válido o no verificado';
    if (error.code === 21610) return 'Template de WhatsApp no válido o no aprobado';
    if (error.code === 63016) return 'Fuera de la ventana de 24hs: hace falta un template aprobado para reabrir la conversación';
    return error.message || 'Error desconocido enviando WhatsApp';
  }
}

const servicio = new WhatsAppRecontactoService();
servicio.PLANTILLAS_PASO = PLANTILLAS_PASO;
module.exports = servicio;
