const jwt = require('jsonwebtoken');
const validator = require('validator');
const ClienteModel = require('../../models/clientes/clienteModel');
const FormLead = require('../../models/formLead/formModel');
const whatsappOtpService = require('../../services/whatsappOtpService');
const { validateRecaptcha } = require('../../services/recaptchaService');
const PolizaModel = require('../../models/poliza/polizaModel');
const PolizaDocumentosModel = require('../../models/poliza/polizaDocumentosModel');
const db = require('../../config/db');
const { resolverPartidoAMBA, listarLocalidadesHabilitadas } = require('../../config/partidosBuenosAires');
const autogestionNotificaciones = require('../../services/autogestionNotificacionesService');
const emailService = require('../../services/emailService');
const { obtenerMediosPagoDisponibles } = require('../../config/mediosPagoAutogestion');
const {
  verificarTokenEstado,
  firmarTokenEstado,
  tokenCorrespondeAPoliza,
  VIGENCIA_SESION,
} = require('../../utils/estadoPolizaToken');
const { verificarTokenAcceso } = require('../../utils/accesoDirectoToken');
const fs = require('fs');
const path = require('path');
const PolizaBorradorModel = require('../../models/clientes/polizaBorradorModel');
const { TERMINOS_CONDICIONES } = require('../../config/terminosCondiciones');

// 🧪 TESTING: con OTP_TESTING_BYPASS=1 el código no se manda (en testing no hay
// Twilio/SMTP): vuelve en la respuesta (codigo_testing) y el front lo completa
// solo, para poder recorrer y medir el funnel completo. Doble llave: además la
// unidad de negocio tiene que ser de testing, así un .env copiado a prod no lo
// activa.
const otpTestingBypass = () =>
  process.env.OTP_TESTING_BYPASS === '1' && /testing/i.test(process.env.BUSINESS_UNIT || '');

// Envía el OTP por el canal elegido: 'whatsapp' (default) o 'email' (requiere
// que el cliente tenga correo cargado). Devuelve el canal efectivamente usado.
async function enviarOtpPorCanal(cliente, codigo, canalPedido) {
  if (otpTestingBypass()) {
    console.log(`🧪 OTP de testing NO enviado (cliente ${cliente.id}, canal pedido: ${canalPedido || 'whatsapp'})`);
    return canalPedido === 'email' && cliente.correo ? 'email' : 'whatsapp';
  }
  if (canalPedido === 'email') {
    if (!cliente.correo) {
      const err = new Error('No tenés un email cargado para recibir el código por ese medio.');
      err.code = 'SIN_EMAIL';
      throw err;
    }
    await emailService.enviarCodigoOtp(cliente.correo, codigo);
    return 'email';
  }
  await whatsappOtpService.enviarCodigo(
    cliente.telefono,
    process.env.WHATSAPP_OTP_TEMPLATE_SID,
    codigo,
    { urlVerificacion: urlVerificacionCliente(cliente.id) },
  );
  return 'whatsapp';
}

const CLIENTE_JWT_ISSUER = `${process.env.BUSINESS_UNIT}-cliente`;

const MENSAJE_FUERA_DE_ZONA =
  'Por ahora la afiliación 100% online está disponible solo en CABA y el Gran Buenos Aires. ' +
  'Para otras zonas, un asesor te puede ayudar a completar la afiliación.';

const MENSAJE_GENERICO_INICIAR =
  'No pudimos procesar tu solicitud con esos datos. Verificá la información e intentá nuevamente.';

// Base pública de la app de autogestión (detrás de nginx en prod). Se usa para el
// deep link del OTP: abrir /verificar?c=<id> desde el WhatsApp permite retomar la
// verificación en el teléfono aunque se haya empezado en otra pantalla.
const AUTOGESTION_PUBLIC_URL = (
  process.env.AUTOGESTION_PUBLIC_URL || 'https://360.cober.online/afiliaciones-venta-autogestiva'
).replace(/\/$/, '');

const urlVerificacionCliente = (clienteId) =>
  `${AUTOGESTION_PUBLIC_URL}/autogestion/verificar?c=${encodeURIComponent(clienteId)}`;

// Valida un CUIL/CUIT argentino: 11 dígitos, prefijo conocido y dígito
// verificador correcto (módulo 11). El front genera el CUIL con la misma
// convención (ver components/autogestion/poliza/PasoDatos.tsx → calcularCuil),
// así que esto ataja tanto el viejo "-0" fijo como un tipeo manual inválido.
const CUIL_PREFIJOS_VALIDOS = [20, 23, 24, 27, 30, 33, 34];
const CUIL_PESOS = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
function cuilValido(cuil) {
  const d = String(cuil || '').replace(/\D/g, '');
  if (d.length !== 11) return false;
  if (!CUIL_PREFIJOS_VALIDOS.includes(Number(d.slice(0, 2)))) return false;
  let suma = 0;
  for (let i = 0; i < 10; i++) suma += Number(d[i]) * CUIL_PESOS[i];
  let dv = 11 - (suma % 11);
  if (dv === 11) dv = 0;
  if (dv === 10) return false; // ese DNI usa prefijo 23, no este CUIL
  return dv === Number(d[10]);
}

const soloDigitos = (v) => String(v || '').replace(/\D/g, '');

// Teléfono: laxo, sólo se rechaza lo claramente inválido (el largo real lo
// valida normalizarNumeroWhatsApp en otros flujos). CP: 4 dígitos o CPA (A9999AAA).
const telefonoFormatoOk = (v) => /^\d{8,13}$/.test(soloDigitos(v));
const codigoPostalOk = (v) => /^[A-Za-z]?\d{4}[A-Za-z]{0,3}$/.test(String(v || '').trim());

function emitirTokenCliente(cliente) {
  // 24 h (antes 2 h): el formulario de póliza —DDJJ de salud por persona, fotos
  // de DNI, buscar el CUIL— realistamente pasa la ventana de 2 h y el usuario
  // perdía todo en el submit. El autosave local (frontend) cubre el resto.
  return jwt.sign(
    { sub: cliente.id, scope: 'cliente' },
    process.env.CLIENTE_JWT_SECRET,
    { expiresIn: '24h', issuer: CLIENTE_JWT_ISSUER }
  );
}

/**
 * A diferencia del login (donde el reCAPTCHA es opcional si no viene el token,
 * ver authController.js), acá es OBLIGATORIO: iniciar/reenviar disparan un
 * WhatsApp real con costo, así que un request sin token o con score bajo se
 * rechaza directamente, sin bypass posible.
 */
async function exigirRecaptcha(req, res, action) {
  const { recaptchaToken } = req.body;
  if (!recaptchaToken) {
    res.status(400).json({ message: 'Verificación de seguridad requerida.', code: 'RECAPTCHA_TOKEN_REQUIRED' });
    return false;
  }
  const validacion = await validateRecaptcha(recaptchaToken, action, req.ip);
  if (!validacion.success) {
    res.status(400).json({
      message: 'Verificación de seguridad falló. Por favor intentá nuevamente.',
      code: validacion.code || 'RECAPTCHA_FAILED',
    });
    return false;
  }
  return true;
}

/**
 * Catálogo público de zonas habilitadas (CABA + AMBA) para el <select> de la
 * landing. El front ya no depende de Google Places para resolver el partido: la
 * lista sale del mismo config que valida `iniciar`, así que no se puede
 * desincronizar. Sin JWT ni reCAPTCHA: es un GET estático de bajo costo.
 */
const listarLocalidades = (_req, res) => {
  res.set('Cache-Control', 'public, max-age=3600');
  return res.status(200).json({ localidades: listarLocalidadesHabilitadas() });
};

// Medios de pago del cotizador: sólo los que tienen una promo activa vinculada
// en la DB, con su descuento. Sin cache: una promo desactivada deja de ofrecerse ya.
const listarMediosPago = async (_req, res) => {
  try {
    return res.status(200).json({ medios_pago: await obtenerMediosPagoDisponibles() });
  } catch (error) {
    console.error('❌ Error en clientes/medios-pago:', error);
    return res.status(500).json({ message: 'Error en el servidor.', code: 'INTERNAL_ERROR' });
  }
};

const iniciar = async (req, res) => {
  try {
    if (!(await exigirRecaptcha(req, res, 'cliente_iniciar'))) return;

    // El formulario de inicio ya no pide DNI (se pide en la solicitud) ni email:
    // la cuenta se identifica por el teléfono que valida con el código.
    const {
      nombre,
      apellido,
      telefono,
      email,
      localidad,
      localidad_partido,
      localidad_provincia,
    } = req.body;

    // El email es OPCIONAL: se pide en /iniciar para tener el canal barato de
    // confirmación desde el arranque. Si viene, validarDatosLead chequea formato.
    const emailLimpio =
      typeof email === 'string' && email.trim() ? email.trim().toLowerCase() : null;

    const errores = FormLead.validarDatosLead({
      nombre,
      apellido,
      numero_contacto: telefono,
      correo: emailLimpio || undefined,
      localidad,
    });
    if (errores.length > 0) {
      return res.status(400).json({ message: 'Error de validación', errores, code: 'VALIDATION_ERROR' });
    }

    // Zona de servicio: la afiliación online solo se completa en AMBA (CABA + GBA).
    // Se resuelve al partido canónico para guardarlo consistente con el resto del
    // sistema (dashboard por partido, flujo de vendedor). Se valida también acá y
    // no solo en el front: una request directa a la API no puede saltear el filtro.
    const partidoCanonico = resolverPartidoAMBA(localidad, {
      partidoHint: localidad_partido,
      provinciaHint: localidad_provincia,
    });
    if (!partidoCanonico) {
      return res.status(400).json({ message: MENSAJE_FUERA_DE_ZONA, code: 'FUERA_DE_ZONA' });
    }

    const telefonoNormalizado = ClienteModel.normalizarTelefono(telefono);

    const { cliente, rechazado, motivo } = await ClienteModel.resolverParaIniciar({
      nombre,
      apellido,
      telefono: telefonoNormalizado,
      // Se persiste el PARTIDO canónico (consistente con dashboard / vendedor),
      // no la localidad "fina" que devuelve Google.
      localidad: partidoCanonico,
      correo: emailLimpio,
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    if (rechazado && motivo === 'TELEFONO_EN_USO') {
      // Una sola solicitud por teléfono. Se avisa (sin revelar el DNI de la otra
      // cuenta) para que la persona retome la que ya tiene en vez de duplicarla.
      return res.status(409).json({
        message:
          'Este teléfono ya está asociado a otra solicitud. Si ya empezaste tu afiliación, ingresá con el mismo DNI o entrá a «Ver mi solicitud».',
        code: 'TELEFONO_EN_USO',
      });
    }

    if (rechazado) {
      // Mismo mensaje que cualquier otro error de validación: no confirmamos ni
      // negamos que el DNI ya exista (anti-enumeración).
      return res.status(400).json({ message: MENSAJE_GENERICO_INICIAR, code: 'INICIAR_RECHAZADO' });
    }

    const { codigo, expiraEnSegundos } = await ClienteModel.generarYGuardarOtp(cliente.id);

    let canalUsado;
    try {
      canalUsado = await enviarOtpPorCanal(cliente, codigo, req.body.canal_otp);
    } catch (sendError) {
      if (sendError.code === 'SIN_EMAIL') {
        return res.status(400).json({ message: sendError.message, code: 'SIN_EMAIL' });
      }
      console.error('❌ Error enviando OTP:', sendError.message);
      return res.status(502).json({
        message: 'No pudimos enviar el código. Intentá nuevamente en unos minutos.',
        code: 'OTP_SEND_FAILED',
      });
    }

    return res.status(200).json({
      clienteId: cliente.id,
      expiraEnSegundos,
      canal: canalUsado,
      ...(otpTestingBypass() ? { codigo_testing: codigo } : {}),
    });
  } catch (error) {
    if (error.code === 'OTP_REENVIOS_EXCEDIDOS' || error.code === 'OTP_LIMITE_DIARIO') {
      return res.status(429).json({ message: error.message, code: error.code });
    }
    console.error('❌ Error en clientes/iniciar:', error);
    return res.status(500).json({ message: 'Error en el servidor.', code: 'INTERNAL_ERROR' });
  }
};

const reenviarCodigo = async (req, res) => {
  try {
    if (!(await exigirRecaptcha(req, res, 'cliente_reenvio'))) return;

    const { clienteId, telefono, canal_otp } = req.body;
    if (!clienteId || !telefono) {
      return res.status(400).json({ message: 'Datos incompletos.', code: 'MISSING_FIELDS' });
    }

    const telefonoNormalizado = ClienteModel.normalizarTelefono(telefono);
    const cliente = await ClienteModel.findById(clienteId);

    // Mensaje/código idénticos exista o no el cliente, o coincida o no el teléfono
    // (el teléfono acá funciona como prueba liviana de conocimiento, no como auth
    // real — mitiga golpear IDs secuenciales al voleo, no reemplaza el rate limiter).
    if (!cliente || cliente.telefono !== telefonoNormalizado) {
      return res.status(404).json({ message: 'No encontramos esa solicitud.', code: 'CLIENTE_NOT_FOUND' });
    }

    if (cliente.telefono_verificado) {
      return res.status(400).json({ message: 'Este teléfono ya fue verificado.', code: 'YA_VERIFICADO' });
    }

    const { codigo, expiraEnSegundos } = await ClienteModel.generarYGuardarOtp(cliente.id);

    let canalUsado;
    try {
      canalUsado = await enviarOtpPorCanal(cliente, codigo, canal_otp);
    } catch (sendError) {
      if (sendError.code === 'SIN_EMAIL') {
        return res.status(400).json({ message: sendError.message, code: 'SIN_EMAIL' });
      }
      console.error('❌ Error reenviando OTP:', sendError.message);
      return res.status(502).json({
        message: 'No pudimos enviar el código. Intentá nuevamente en unos minutos.',
        code: 'OTP_SEND_FAILED',
      });
    }

    return res.status(200).json({
      clienteId: cliente.id,
      expiraEnSegundos,
      canal: canalUsado,
      ...(otpTestingBypass() ? { codigo_testing: codigo } : {}),
    });
  } catch (error) {
    if (error.code === 'OTP_REENVIOS_EXCEDIDOS' || error.code === 'OTP_LIMITE_DIARIO') {
      return res.status(429).json({ message: error.message, code: error.code });
    }
    console.error('❌ Error en clientes/reenviar-codigo:', error);
    return res.status(500).json({ message: 'Error en el servidor.', code: 'INTERNAL_ERROR' });
  }
};

const validarCodigo = async (req, res) => {
  try {
    const { clienteId, codigo } = req.body;
    if (!clienteId || !codigo) {
      return res.status(400).json({ message: 'Datos incompletos.', code: 'MISSING_FIELDS' });
    }

    const resultado = await ClienteModel.validarOtp(clienteId, codigo);

    if (!resultado.ok) {
      switch (resultado.motivo) {
        case 'BLOQUEADO':
          return res.status(423).json({
            message: 'Demasiados intentos incorrectos. Probá de nuevo más tarde.',
            code: 'CLIENTE_OTP_BLOQUEADO',
            // El front lo muestra como hora local ("reintentá a partir de las 14:35").
            lockUntil: resultado.lockUntil ? new Date(resultado.lockUntil).toISOString() : null,
          });
        case 'EXPIRADO':
          return res.status(400).json({
            message: 'El código expiró. Pedí uno nuevo.',
            code: 'CLIENTE_OTP_EXPIRADO',
          });
        case 'NOT_FOUND':
          return res.status(404).json({ message: 'Solicitud no encontrada.', code: 'CLIENTE_NOT_FOUND' });
        default:
          return res.status(400).json({ message: 'Código incorrecto.', code: 'CLIENTE_OTP_INCORRECTO' });
      }
    }

    const token = emitirTokenCliente(resultado.cliente);

    return res.status(200).json({
      token,
      cliente: {
        id: resultado.cliente.id,
        nombre: resultado.cliente.nombre,
        apellido: resultado.cliente.apellido,
        tieneProspecto: Boolean(resultado.cliente.prospecto_id),
      },
    });
  } catch (error) {
    console.error('❌ Error en clientes/validar-codigo:', error);
    return res.status(500).json({ message: 'Error en el servidor.', code: 'INTERNAL_ERROR' });
  }
};

// ── Acceso directo desde el Cober Flow (WhatsApp), sin OTP ──────────────────
// Canjea el token firmado (utils/accesoDirectoToken) por la sesión de cliente
// normal. El link se mandó por WhatsApp al número ya contactado; entrar por él
// se trata como prueba de posesión y deja la cuenta verificada. Re-usable
// mientras el token no expire.
const accesoDirecto = async (req, res) => {
  try {
    const { token } = req.body || {};
    if (!token) {
      return res.status(400).json({ message: 'Falta el token de acceso.', code: 'ACCESO_TOKEN_REQUERIDO' });
    }

    const datos = verificarTokenAcceso(token);
    if (!datos) {
      return res.status(400).json({
        message: 'El enlace no es válido o venció. Ingresá con tu teléfono para recibir un código nuevo.',
        code: 'ACCESO_TOKEN_INVALIDO',
      });
    }

    const cliente = await ClienteModel.findById(datos.clienteId);
    if (!cliente || cliente.estado === 'bloqueado') {
      return res.status(403).json({ message: 'Cuenta no habilitada.', code: 'CLIENTE_DISABLED' });
    }

    if (!cliente.telefono_verificado) {
      await db.query(
        "UPDATE clientes SET telefono_verificado = 1, telefono_verificado_at = NOW(), estado = 'activo', ultimo_acceso_at = NOW() WHERE id = ?",
        [cliente.id]
      );
      cliente.telefono_verificado = 1;
      cliente.estado = 'activo';
    } else {
      await db.query('UPDATE clientes SET ultimo_acceso_at = NOW() WHERE id = ?', [cliente.id]);
    }

    return res.status(200).json({
      token: emitirTokenCliente(cliente),
      cliente: {
        id: cliente.id,
        nombre: cliente.nombre,
        apellido: cliente.apellido,
        tieneProspecto: Boolean(cliente.prospecto_id),
      },
      cotizacionId: datos.cotizacionId,
    });
  } catch (error) {
    console.error('❌ Error en clientes/acceso:', error);
    return res.status(500).json({ message: 'Error en el servidor.', code: 'INTERNAL_ERROR' });
  }
};

// ── "Ver mi solicitud": teléfono → OTP → token de estado de la póliza ──
// Entrada pública desde el landing. No expone si el teléfono existe (mensaje
// genérico) y reutiliza toda la infra de OTP de `clientes`.
const MSJ_SOLICITUD_GENERICO =
  'No encontramos una solicitud con ese teléfono. Revisalo e intentá de nuevo.';

async function polizaVigenteDeProspecto(prospectoId) {
  if (!prospectoId) return null;
  const [rows] = await db.query(
    'SELECT id FROM polizas WHERE prospecto_id = ? AND deleted_at IS NULL ORDER BY id DESC LIMIT 1',
    [prospectoId]
  );
  return rows[0]?.id || null;
}

const consultarSolicitud = async (req, res) => {
  try {
    if (!(await exigirRecaptcha(req, res, 'cliente_consultar'))) return;

    // Por teléfono (la cuenta ya no tiene DNI hasta que genera la solicitud): el
    // código va a ese WhatsApp, así que sólo entra quien tiene el teléfono.
    const { telefono } = req.body;
    if (!telefono) {
      return res.status(400).json({ message: 'Ingresá tu teléfono.', code: 'MISSING_FIELDS' });
    }

    const cliente = await ClienteModel.findByLinea(ClienteModel.normalizarTelefono(telefono));

    // Alcanza con que la cuenta exista: sin póliza generada todavía, al validar el
    // código se retoma la solicitud en curso (ver validarConsulta).
    if (!cliente) {
      return res.status(404).json({ message: MSJ_SOLICITUD_GENERICO, code: 'SOLICITUD_NO_ENCONTRADA' });
    }

    const { codigo, expiraEnSegundos } = await ClienteModel.generarYGuardarOtp(cliente.id);
    try {
      await enviarOtpPorCanal(cliente, codigo, 'whatsapp');
    } catch (whatsappError) {
      console.error('❌ OTP consultar-solicitud:', whatsappError.message);
      return res.status(502).json({
        message: 'No pudimos enviar el código por WhatsApp. Probá de nuevo en unos minutos.',
        code: 'WHATSAPP_SEND_FAILED',
      });
    }

    return res.status(200).json({ clienteId: cliente.id, expiraEnSegundos });
  } catch (error) {
    if (error.code === 'OTP_REENVIOS_EXCEDIDOS') {
      return res.status(429).json({ message: error.message, code: error.code });
    }
    console.error('❌ Error en clientes/consultar-solicitud:', error);
    return res.status(500).json({ message: 'Error en el servidor.', code: 'INTERNAL_ERROR' });
  }
};

const validarConsulta = async (req, res) => {
  try {
    const { clienteId, codigo } = req.body;
    if (!clienteId || !codigo) {
      return res.status(400).json({ message: 'Datos incompletos.', code: 'MISSING_FIELDS' });
    }

    const resultado = await ClienteModel.validarOtp(clienteId, codigo);
    if (!resultado.ok) {
      switch (resultado.motivo) {
        case 'BLOQUEADO':
          return res.status(423).json({ message: 'Demasiados intentos. Probá más tarde.', code: 'CLIENTE_OTP_BLOQUEADO' });
        case 'EXPIRADO':
          return res.status(400).json({ message: 'El código expiró. Pedí uno nuevo.', code: 'CLIENTE_OTP_EXPIRADO' });
        case 'NOT_FOUND':
          return res.status(404).json({ message: 'Solicitud no encontrada.', code: 'CLIENTE_NOT_FOUND' });
        default:
          return res.status(400).json({ message: 'Código incorrecto.', code: 'CLIENTE_OTP_INCORRECTO' });
      }
    }

    const polizaId = await polizaVigenteDeProspecto(resultado.cliente.prospecto_id);
    if (!polizaId) {
      // Todavía no generó la póliza: misma sesión que validar-codigo, para que el
      // front lo lleve a /autogestion/continuar y retome el borrador o el cotizador.
      return res.status(200).json({
        sesion: {
          token: emitirTokenCliente(resultado.cliente),
          cliente: {
            id: resultado.cliente.id,
            nombre: resultado.cliente.nombre,
            apellido: resultado.cliente.apellido,
            tieneProspecto: Boolean(resultado.cliente.prospecto_id),
          },
        },
      });
    }

    // Mismo formato que el token del email, pero de vida corta: acaba de validar
    // OTP, así que si vence vuelve a pedirlo por esta misma pantalla.
    const [pol] = await db.query('SELECT id, created_at FROM polizas WHERE id = ? LIMIT 1', [polizaId]);
    return res.status(200).json({ token: firmarTokenEstado(pol[0], VIGENCIA_SESION) });
  } catch (error) {
    console.error('❌ Error en clientes/validar-consulta:', error);
    return res.status(500).json({ message: 'Error en el servidor.', code: 'INTERNAL_ERROR' });
  }
};

const me = async (req, res) => {
  // Perfil desde req.cliente (resuelto por authenticateCliente a partir del JWT),
  // nunca desde un parámetro de la URL.
  const { id, nombre, apellido, dni, telefono, localidad, correo, prospecto_id, estado } = req.cliente;

  // Snapshot de la última cotización guardada en el prospecto (si la hizo), para
  // que el cotizador pueda precargar el formulario al retomar en vez de arrancar
  // en blanco (los resultados ya se traían solos vía /clientes/cotizaciones; esto
  // completa el resto de los campos del form: edad, tipo de afiliación, etc.).
  let prospecto = null;
  if (prospecto_id) {
    const [prospectoRows] = await db.query(
      'SELECT edad, tipo_afiliacion_id, sueldo_bruto, categoria_monotributo FROM prospectos WHERE id = ? LIMIT 1',
      [prospecto_id]
    );
    if (prospectoRows.length > 0 && prospectoRows[0].edad != null) {
      const [familiaresRows] = await db.query(
        'SELECT vinculo, nombre, edad FROM familiares WHERE prospecto_id = ?',
        [prospecto_id]
      );
      prospecto = { ...prospectoRows[0], familiares: familiaresRows };
    }
  }

  return res.status(200).json({
    id,
    nombre,
    apellido,
    dni,
    telefono,
    localidad,
    correo: correo ?? null,
    tieneProspecto: Boolean(prospecto_id),
    estado,
    prospecto,
  });
};

// Mismos rangos/whitelist que commonValidators.password() usa para otros campos
// del dominio (validators.js) y que FormLead.validarDatosLead exige cuando estos
// campos vienen presentes — acá son obligatorios (edad y tipo_afiliacion_id) o
// condicionalmente obligatorios (sueldo_bruto/categoria_monotributo según el tipo).
// `mediosDisponibles`: values de los medios con promo activa en la DB.
function validarDatosCotizar({ edad, tipo_afiliacion_id, sueldo_bruto, categoria_monotributo, medio_pago }, mediosDisponibles) {
  const errores = [];

  if (!medio_pago || !mediosDisponibles.includes(medio_pago)) {
    errores.push('El medio de pago es requerido y debe ser una de las opciones disponibles.');
  }

  if (edad === undefined || edad === null || edad === '' || !validator.isInt(edad.toString(), { min: 0, max: 120 })) {
    errores.push('La edad es requerida y debe ser un número entero entre 0 y 120.');
  }

  if (
    tipo_afiliacion_id === undefined ||
    tipo_afiliacion_id === null ||
    tipo_afiliacion_id === '' ||
    !validator.isInt(tipo_afiliacion_id.toString(), { min: 1, max: 10 })
  ) {
    errores.push('El tipo de afiliación es requerido y debe ser válido.');
  }

  const tipoAfiliacionNum = Number(tipo_afiliacion_id);
  if (tipoAfiliacionNum === 2 && (sueldo_bruto === undefined || sueldo_bruto === null || sueldo_bruto === '')) {
    errores.push('El sueldo bruto es requerido para afiliación con recibo de sueldo.');
  }
  if (sueldo_bruto !== undefined && sueldo_bruto !== null && sueldo_bruto !== '') {
    if (!validator.isFloat(sueldo_bruto.toString(), { min: 0, max: 10000000 })) {
      errores.push('El sueldo bruto debe ser un número positivo menor a 10,000,000.');
    }
  }

  if (tipoAfiliacionNum === 3 && !categoria_monotributo) {
    errores.push('La categoría de monotributo es requerida para afiliación monotributista.');
  }
  if (categoria_monotributo) {
    const categoriasValidas = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'A exento', 'B exento'];
    if (!categoriasValidas.includes(categoria_monotributo)) {
      errores.push('La categoría de monotributo seleccionada no es válida.');
    }
  }

  return errores;
}

const cotizar = async (req, res) => {
  try {
    const { edad, tipo_afiliacion_id, sueldo_bruto, categoria_monotributo, familiares, medio_pago } = req.body;

    const mediosDisponibles = (await obtenerMediosPagoDisponibles()).map((m) => m.value);
    const errores = validarDatosCotizar(
      { edad, tipo_afiliacion_id, sueldo_bruto, categoria_monotributo, medio_pago },
      mediosDisponibles
    );
    if (errores.length > 0) {
      return res.status(400).json({ message: 'Error de validación', errores, code: 'VALIDATION_ERROR' });
    }

    const resultado = await ClienteModel.cotizar(req.cliente.id, {
      edad,
      tipo_afiliacion_id,
      sueldo_bruto,
      categoria_monotributo,
      familiares,
      medio_pago,
    });

    if (resultado.esMayor65) {
      return res.status(200).json({
        message: 'No es posible generar una cotización para mayores de 65 años por este medio. Un asesor se va a contactar.',
        code: 'FUERA_DE_EDAD',
        prospectoId: resultado.prospectoId,
      });
    }

    return res.status(200).json({ prospectoId: resultado.prospectoId, resultados: resultado.resultados });
  } catch (error) {
    if (error.errores && Array.isArray(error.errores)) {
      return res.status(400).json({ message: 'Error de validación', errores: error.errores, code: 'VALIDATION_ERROR' });
    }
    console.error('❌ Error en clientes/cotizar:', error);
    return res.status(500).json({ message: 'Error en el servidor.', code: 'INTERNAL_ERROR' });
  }
};

const getCotizaciones = async (req, res) => {
  try {
    if (!req.cliente.prospecto_id) {
      return res.status(200).json([]);
    }
    const cotizaciones = await FormLead.getCotizacionesByProspecto(req.cliente.prospecto_id);
    return res.status(200).json(cotizaciones);
  } catch (error) {
    console.error('❌ Error en clientes/cotizaciones:', error);
    return res.status(500).json({ message: 'Error en el servidor.', code: 'INTERNAL_ERROR' });
  }
};

const preferenciaEntrega = async (req, res) => {
  try {
    if (!req.cliente.prospecto_id) {
      return res.status(400).json({ message: 'Todavía no generaste una cotización.', code: 'SIN_PROSPECTO' });
    }

    const { canal, correo } = req.body;
    const canalesValidos = ['email', 'llamada', 'whatsapp'];
    if (!canal || !canalesValidos.includes(canal)) {
      return res.status(400).json({ message: 'Canal de entrega no válido', code: 'CANAL_INVALIDO' });
    }

    await FormLead.registrarPreferenciaEntrega(req.cliente.prospecto_id, canal, req.cliente.telefono, correo);

    return res.status(200).json({ message: 'Preferencia de entrega registrada exitosamente', canal });
  } catch (error) {
    console.error('❌ Error en clientes/preferencia-entrega:', error);
    return res.status(500).json({ message: 'Error en el servidor.', code: 'INTERNAL_ERROR' });
  }
};

// Validación propia de autogestión: a diferencia de
// PolizaModel.validarFormularioCompleto (pensada para el vendedor), acá NO se
// exige numero_poliza_vendedor (no hay vendedor cargando un número manual) ni
// que documentos_titular ya tenga los archivos — los documentos se suben
// después, contra el poliza_id recién creado (ver subirDocumentoPoliza).
// `cliente` es req.cliente (fila de clientes ya verificada): se usa para cruzar
// el DNI de la solicitud contra el DNI que verificó el teléfono por WhatsApp.
function validarDatosPoliza({ datos_personales, saludTerminos, integrantes }, cliente) {
  const errores = [];
  const dp = datos_personales || {};

  // Integrantes: mismo CUIL que el titular (lo cargan a mano, se valida el DV).
  (Array.isArray(integrantes) ? integrantes : []).forEach((i, idx) => {
    const quien = `${i?.nombre || ''} ${i?.apellido || ''}`.trim() || `el integrante ${idx + 1}`;
    if (!i?.cuil) errores.push(`El CUIL de ${quien} es requerido.`);
    else if (!cuilValido(i.cuil)) errores.push(`El CUIL de ${quien} no es válido (revisá el dígito verificador).`);
  });

  if (!dp.nombre) errores.push('El nombre es requerido.');
  if (!dp.apellido) errores.push('El apellido es requerido.');

  if (!dp.dni) {
    errores.push('El DNI es requerido.');
  } else if (!/^\d{7,8}$/.test(soloDigitos(dp.dni))) {
    errores.push('El DNI debe tener 7 u 8 dígitos.');
  } else if (cliente?.dni && soloDigitos(dp.dni) !== soloDigitos(cliente.dni)) {
    // El DNI de la póliza tiene que ser el del titular verificado: si no coincide,
    // o hay un error de tipeo o alguien está cargando datos de otra persona.
    errores.push('El DNI de la solicitud no coincide con el DNI verificado de tu cuenta.');
  }

  if (!dp.cuil) errores.push('El CUIL es requerido.');
  else if (!cuilValido(dp.cuil)) errores.push('El CUIL no es válido (revisá el dígito verificador).');

  if (!dp.email) errores.push('El email es requerido.');
  else if (!validator.isEmail(String(dp.email).trim())) errores.push('El formato del email no es válido.');

  if (!dp.telefono) errores.push('El teléfono es requerido.');
  else if (!telefonoFormatoOk(dp.telefono)) errores.push('El teléfono no parece válido.');

  if (dp.cod_postal && !codigoPostalOk(dp.cod_postal)) {
    errores.push('El código postal no es válido (4 dígitos o formato A9999AAA).');
  }

  if (!saludTerminos?.respuestas || Object.keys(saludTerminos.respuestas).length === 0) {
    errores.push('Falta completar la declaración jurada de salud.');
  }

  return errores;
}

const crearPoliza = async (req, res) => {
  try {
    if (!req.cliente.prospecto_id) {
      return res.status(400).json({ message: 'Todavía no generaste una cotización.', code: 'SIN_PROSPECTO' });
    }

    const { cotizacion_id, form } = req.body;
    if (!cotizacion_id || !form) {
      return res.status(400).json({ message: 'Datos incompletos.', code: 'MISSING_FIELDS' });
    }

    // Nunca confiar en un cotizacion_id que venga del cliente sin validar que
    // sea suya: si no le pertenece, se trata como no encontrada (misma lógica
    // anti-enumeración que el resto de este controller).
    const [cotizacionRows] = await db.query(
      'SELECT id FROM cotizaciones WHERE id = ? AND prospecto_id = ? LIMIT 1',
      [cotizacion_id, req.cliente.prospecto_id]
    );
    if (cotizacionRows.length === 0) {
      return res.status(404).json({ message: 'No encontramos esa cotización.', code: 'COTIZACION_NOT_FOUND' });
    }

    const errores = validarDatosPoliza(form, req.cliente);
    if (errores.length > 0) {
      return res.status(400).json({ message: 'Error de validación', errores, code: 'VALIDATION_ERROR' });
    }

    // Alta por teléfono: la cuenta recién tiene DNI acá. Se guarda en la cuenta y
    // en el prospecto; si ya es de otra cuenta (otra persona, otro teléfono), se frena.
    if (!req.cliente.dni) {
      const dni = soloDigitos(form.datos_personales.dni);
      const otra = await ClienteModel.findByDni(dni);
      if (otra && otra.id !== req.cliente.id) {
        return res.status(409).json({
          message:
            'Ese DNI ya tiene una solicitud con otro teléfono. Ingresá con el teléfono de esa solicitud desde «Ver mi solicitud» o comunicate con nosotros.',
          code: 'DNI_EN_OTRA_CUENTA',
        });
      }
      try {
        await db.query('UPDATE clientes SET dni = ? WHERE id = ? AND dni IS NULL', [dni, req.cliente.id]);
      } catch (dupError) {
        if (dupError.code === 'ER_DUP_ENTRY') {
          return res.status(409).json({
            message: 'Ese DNI ya tiene una solicitud con otro teléfono. Comunicate con nosotros para continuar.',
            code: 'DNI_EN_OTRA_CUENTA',
          });
        }
        throw dupError;
      }
      await db.query("UPDATE prospectos SET dni = ? WHERE id = ? AND (dni IS NULL OR dni = '')", [
        dni,
        req.cliente.prospecto_id,
      ]);
      req.cliente.dni = dni;
    }

    // El email también se pide recién en la solicitud: sin copiarlo a la cuenta y al
    // prospecto no salen los emails de «solicitud recibida» ni de cambio de estado
    // (autogestionNotificacionesService lee prospectos.correo) y tampoco el código por email.
    const email = String(form.datos_personales.email || '').trim().toLowerCase();
    if (email) {
      await db.query("UPDATE clientes SET correo = ? WHERE id = ? AND (correo IS NULL OR correo = '')", [email, req.cliente.id]);
      await db.query("UPDATE prospectos SET correo = ? WHERE id = ? AND (correo IS NULL OR correo = '')", [
        email,
        req.cliente.prospecto_id,
      ]);
    }

    // Fecha de solicitud = día en que el cliente inició la solicitud (creación del
    // borrador). En la venta con asesor la cargaba el vendedor; sin ella el PDF
    // muestra "No especificada". created_at viene como string en hora local de
    // la base (Argentina, dateStrings: true), así que los 10 primeros caracteres
    // ya son la fecha correcta.
    if (!form.datos_personales?.fecha_solicitud) {
      const borrador = await PolizaBorradorModel.obtenerPorCliente(req.cliente.id).catch(() => null);
      const inicio = String(borrador?.created_at || '').slice(0, 10);
      form.datos_personales = {
        ...(form.datos_personales || {}),
        fecha_solicitud: /^\d{4}-\d{2}-\d{2}$/.test(inicio)
          ? inicio
          : new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date()),
      };
    }

    // created_by: null — igual que el bot de WhatsApp (ver bot-wss-baileys/poliza-form),
    // la póliza queda sin vendedor asignado y entra al pipeline en estado
    // 'asesor'; admin/backoffice ya listan y procesan pólizas sin created_by.
    const resultado = await PolizaModel.crear({
      prospecto_id: req.cliente.prospecto_id,
      cotizacion_id,
      form,
      created_by: null,
      estado: 'asesor',
      motivo_cambio_estado: 'Póliza generada por autogestión web',
    });

    // Los documentos que ya estaban guardados en el borrador se adjuntan acá (sin
    // volver a subirlos). El front sólo sube lo que no esté en
    // documentos_adjuntados. Best-effort: si falla, el front sube todo él mismo.
    let documentosAdjuntados = [];
    try {
      documentosAdjuntados = await adjuntarDocumentosDelBorrador(req.cliente.id, resultado.id, form);
    } catch (e) {
      console.error('⚠️ adjuntarDocumentosDelBorrador:', e.message);
    }

    // Notifica al vendedor asignado + cola de backoffice + email de confirmación
    // al cliente. Best-effort: no bloquea ni falla la respuesta.
    autogestionNotificaciones
      .notificarNuevaSolicitud(resultado.id)
      .catch((e) => console.error('⚠️ notificarNuevaSolicitud:', e.message));

    return res.status(201).json({
      id: resultado.id,
      numero_poliza: resultado.numero_poliza,
      documentos_adjuntados: documentosAdjuntados,
      // Link a la página de estado (mismo que va por email). El front lo muestra
      // en la pantalla de éxito así el cliente no depende sólo del mail.
      estado_url: await autogestionNotificaciones.urlEstado(resultado.id),
    });
  } catch (error) {
    if (typeof error.message === 'string' && error.message.startsWith('Ya existe una póliza')) {
      // No es un dead-end: pasa habitualmente cuando el cliente reenvía el
      // formulario con una cotización vieja (pestaña abierta de antes). Le
      // devolvemos el link a su solicitud ya generada para que el front lo
      // redirija en vez de mostrar un error sin salida.
      const polizaId = await polizaVigenteDeProspecto(req.cliente.prospecto_id);
      return res.status(409).json({
        message: error.message,
        code: 'POLIZA_YA_EXISTE',
        estado_url: polizaId ? await autogestionNotificaciones.urlEstado(polizaId) : null,
      });
    }
    console.error('❌ Error en clientes/polizas (crear):', error);
    return res.status(500).json({ message: 'Error en el servidor.', code: 'INTERNAL_ERROR' });
  }
};

// Paso "Resumen" (último) del form de /autogestion/poliza, tal como lo guarda
// el autoguardado en polizas_borrador.datos.step.
const PASO_RESUMEN_POLIZA = 4;

// Términos y Condiciones de la afiliación (/autogestion/terminos). Sólo se
// entregan a un cliente con sesión que está en el último paso de su solicitud:
// borrador guardado en el paso Resumen y sin póliza ya generada. El frontend
// guarda el borrador antes de abrir la página, así el paso está al día.
const terminosCondiciones = async (req, res) => {
  try {
    const borrador = await PolizaBorradorModel.obtenerPorCliente(req.cliente.id);
    const enUltimoPaso = !!borrador && Number(borrador.datos?.step) === PASO_RESUMEN_POLIZA;
    if (!enUltimoPaso || (await polizaVigenteDeProspecto(req.cliente.prospecto_id))) {
      return res.status(403).json({
        message: 'Los términos y condiciones se consultan desde el último paso de tu solicitud.',
        code: 'TERMINOS_NO_DISPONIBLES',
      });
    }
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ ...TERMINOS_CONDICIONES, cotizacion_id: borrador.cotizacion_id ?? null });
  } catch (error) {
    console.error('❌ Error en clientes/terminos:', error);
    return res.status(500).json({ message: 'Error en el servidor.', code: 'INTERNAL_ERROR' });
  }
};

// Corte A: /autogestion/continuar. Dado un cliente ya verificado, resuelve en qué
// punto del funnel está para llevarlo directo. Si ya generó la póliza, lo manda a
// la página de estado; si no, al cotizador (que maneja el caso "sin cotización").
const continuar = async (req, res) => {
  try {
    if (req.cliente.prospecto_id) {
      const [pol] = await db.query(
        'SELECT id FROM polizas WHERE prospecto_id = ? AND deleted_at IS NULL ORDER BY id DESC LIMIT 1',
        [req.cliente.prospecto_id]
      );
      if (pol.length > 0) {
        return res.status(200).json({
          paso: 'estado',
          estado_url: await autogestionNotificaciones.urlEstado(pol[0].id),
        });
      }
    }
    // Solicitud empezada y sin enviar: el front muestra el % y ofrece seguir.
    const borrador = await borradorResumen(req.cliente);
    if (borrador) return res.status(200).json({ paso: 'borrador', borrador });
    return res.status(200).json({ paso: 'cotizador' });
  } catch (error) {
    console.error('❌ Error en clientes/continuar:', error);
    return res.status(500).json({ message: 'Error en el servidor.', code: 'INTERNAL_ERROR' });
  }
};

const TIPOS_DOCUMENTO_VALIDOS = ['dni_frente', 'dni_dorso', 'recibo_sueldo', 'constancia_afip'];
const DOC_TIPO_LABEL = {
  dni_frente: 'DNI (frente)',
  dni_dorso: 'DNI (dorso)',
  recibo_sueldo: 'Recibo de sueldo',
  constancia_afip: 'Constancia de AFIP',
};

// poliza_documentos.tipo_documento es un ENUM que no tiene 'constancia_afip'
// (su equivalente es 'certificado_afip'); con STRICT_TRANS_TABLES el INSERT
// fallaba y la constancia de los monotributistas nunca se guardaba. Autogestión
// sigue usando 'constancia_afip' en todo lo demás: se traduce sólo contra la DB.
const tipoDocumentoParaDb = (tipo) => (tipo === 'constancia_afip' ? 'certificado_afip' : tipo);
const tipoDocumentoDesdeDb = (tipo) => (tipo === 'certificado_afip' ? 'constancia_afip' : tipo);

// poliza_documentos.subido_por es NOT NULL con FK a users(id) — a diferencia
// de polizas.created_by, no admite NULL. Como acá no hay vendedor, se atribuye
// a un usuario "sistema" dedicado, deshabilitado (is_enabled = 0, sin login
// posible) creado por la migración 20260825_create_sistema_autogestion_user.sql.
const SISTEMA_AUTOGESTION_USER_ID = 197;

function parseJsonSafe(v, fallback) {
  if (!v) return fallback;
  try { return typeof v === 'string' ? JSON.parse(v) : v; } catch { return fallback; }
}

function normalizarIntegranteIndex(raw) {
  if (raw === undefined || raw === null || raw === '' || raw === 'null') return null;
  const parsed = parseInt(raw, 10);
  return Number.isNaN(parsed) ? null : parsed;
}

// Guarda el archivo en poliza_documentos (fuente de verdad) y reconcilia el flag
// denormalizado polizas.documentos_*: la póliza de autogestión se crea con TODOS
// los flags en false (ver crearPoliza) y recién acá, con el archivo ya guardado,
// se marca true. Así la póliza deja de "afirmar" documentos que no tiene. Los
// envíos son secuenciales desde el cliente (sin concurrencia); si la
// reconciliación fallara, no se rompe la subida (el archivo ya está).
async function guardarYReconciliarDocumento({ polizaId, file, tipoDocumento, integranteIndex }) {
  const guardarRes = await PolizaDocumentosModel.guardar({
    poliza_id: polizaId,
    tipo_documento: tipoDocumentoParaDb(tipoDocumento),
    integrante_index: integranteIndex,
    nombre_original: file.originalname,
    nombre_archivo: file.filename,
    ruta_archivo: file.path,
    tipo_mime: file.mimetype,
    tamaño_bytes: file.size,
    subido_por: SISTEMA_AUTOGESTION_USER_ID,
  });

  try {
    const [rows] = await db.query(
      'SELECT documentos_titular, documentos_integrantes FROM polizas WHERE id = ? LIMIT 1',
      [polizaId]
    );
    const dt = parseJsonSafe(rows[0]?.documentos_titular, {});
    const di = parseJsonSafe(rows[0]?.documentos_integrantes, {});
    if (integranteIndex === null) {
      dt[tipoDocumento] = true;
    } else {
      di[integranteIndex] = { ...(di[integranteIndex] || {}), [tipoDocumento]: true };
    }
    await db.query(
      'UPDATE polizas SET documentos_titular = ?, documentos_integrantes = ? WHERE id = ?',
      [JSON.stringify(dt), JSON.stringify(di), polizaId]
    );
  } catch (reconcileErr) {
    console.error('⚠️ No se pudo reconciliar documentos_* de la póliza:', reconcileErr.message);
  }

  return guardarRes;
}

const subirDocumentoPoliza = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No se recibió ningún archivo.', code: 'NO_FILE' });
    }

    const { poliza_id, tipo_documento, integrante_index } = req.body;
    if (!poliza_id || !TIPOS_DOCUMENTO_VALIDOS.includes(tipo_documento)) {
      return res.status(400).json({ message: 'Datos incompletos o inválidos.', code: 'MISSING_FIELDS' });
    }

    // Igual que en crearPoliza: la póliza debe pertenecer al prospecto del
    // cliente autenticado, nunca confiar en el poliza_id recibido sin validar.
    const [polizaRows] = await db.query(
      'SELECT id FROM polizas WHERE id = ? AND prospecto_id = ? LIMIT 1',
      [poliza_id, req.cliente.prospecto_id]
    );
    if (polizaRows.length === 0) {
      return res.status(404).json({ message: 'Póliza no encontrada.', code: 'POLIZA_NOT_FOUND' });
    }

    const guardarRes = await guardarYReconciliarDocumento({
      polizaId: parseInt(poliza_id, 10),
      file: req.file,
      tipoDocumento: tipo_documento,
      integranteIndex: normalizarIntegranteIndex(integrante_index),
    });

    const publicUrl = `${req.protocol}://${req.get('host')}/api/polizas/documentos/${guardarRes.public_hash}`;

    return res.status(201).json({
      documento_id: guardarRes.id,
      public_hash: guardarRes.public_hash,
      public_url: publicUrl,
      nombre_archivo: req.file.filename,
      nombre_original: req.file.originalname,
      tamaño: req.file.size,
      tipo_mime: req.file.mimetype,
    });
  } catch (error) {
    console.error('❌ Error en clientes/polizas/documentos:', error);
    return res.status(500).json({ message: 'Error en el servidor.', code: 'INTERNAL_ERROR' });
  }
};

// ── Página pública de estado de la solicitud (Corte B) ──────────────────────
// Acceso por token firmado (utils/estadoPolizaToken), sin sesión de cliente:
// el link se manda por email al crear la póliza y al cambiar de estado.

// Documentos que una solicitud de autogestión espera tener, derivados del form.
function documentosEsperados(datosPersonales, integrantes) {
  const dp = datosPersonales || {};
  const ints = Array.isArray(integrantes) ? integrantes : [];
  const esperados = [];
  const nombreTitular = `${dp.nombre || ''} ${dp.apellido || ''}`.trim() || 'Titular';
  esperados.push({ key: 'T:dni_frente', integrante_index: null, tipo_documento: 'dni_frente', persona: nombreTitular });
  esperados.push({ key: 'T:dni_dorso', integrante_index: null, tipo_documento: 'dni_dorso', persona: nombreTitular });
  if (String(dp.tipo_afiliacion) === '2') {
    esperados.push({ key: 'T:recibo_sueldo', integrante_index: null, tipo_documento: 'recibo_sueldo', persona: nombreTitular });
  } else if (String(dp.tipo_afiliacion) === '3') {
    esperados.push({ key: 'T:constancia_afip', integrante_index: null, tipo_documento: 'constancia_afip', persona: nombreTitular });
  }
  ints.forEach((it, i) => {
    const persona = `${it.nombre || ''} ${it.apellido || ''}`.trim() || `Integrante ${i + 1}`;
    esperados.push({ key: `${i}:dni_frente`, integrante_index: i, tipo_documento: 'dni_frente', persona });
    esperados.push({ key: `${i}:dni_dorso`, integrante_index: i, tipo_documento: 'dni_dorso', persona });
  });
  return esperados;
}

async function resolverPolizaDesdeToken(req, res) {
  // Header (GET) o body (multipart). Nunca query string: quedaría en los logs de nginx.
  const token = req.get('X-Estado-Token') || req.body?.token;
  const payload = token && verificarTokenEstado(token);
  if (!payload) {
    res.status(401).json({ message: 'El enlace no es válido o venció.', code: 'TOKEN_INVALIDO' });
    return null;
  }
  const [rows] = await db.query(
    `SELECT id, numero_poliza, estado, motivo_cambio_estado, fecha_cambio_estado,
            datos_personales, integrantes, created_at
     FROM polizas WHERE id = ? LIMIT 1`,
    [payload.polizaId]
  );
  // Si el id existe pero es otra póliza (ids reusados), se responde igual que si
  // no existiera: no se confirma nada sobre la fila ajena.
  if (rows.length === 0 || !tokenCorrespondeAPoliza(payload, rows[0])) {
    res.status(404).json({ message: 'No encontramos la solicitud.', code: 'NOT_FOUND' });
    return null;
  }
  return rows[0];
}

async function faltantesDePoliza(poliza) {
  const [docs] = await db.query(
    'SELECT tipo_documento, integrante_index FROM poliza_documentos WHERE poliza_id = ?',
    [poliza.id]
  );
  const subidos = new Set(
    docs.map((d) => `${d.integrante_index === null ? 'T' : d.integrante_index}:${tipoDocumentoDesdeDb(d.tipo_documento)}`)
  );
  return documentosEsperados(
    parseJsonSafe(poliza.datos_personales, {}),
    parseJsonSafe(poliza.integrantes, [])
  )
    .filter((e) => !subidos.has(e.key))
    .map((e) => ({
      integrante_index: e.integrante_index,
      tipo_documento: e.tipo_documento,
      tipo_label: DOC_TIPO_LABEL[e.tipo_documento],
      persona: e.persona,
    }));
}

const polizaEstado = async (req, res) => {
  try {
    const poliza = await resolverPolizaDesdeToken(req, res);
    if (!poliza) return;

    // Vista completa de la solicitud (solo lectura) para la página del link del
    // mail: cotización + todos los datos del formulario + documentos.
    const full = await PolizaModel.obtenerCompleta(poliza.id).catch((e) => {
      console.error('⚠️ polizaEstado obtenerCompleta:', e.message);
      return null;
    });

    const dp = full?.datos_personales || parseJsonSafe(poliza.datos_personales, {});
    const integrantes = full?.integrantes || parseJsonSafe(poliza.integrantes, []);

    let detallesCot = [];
    if (full?.cotizacion_id) {
      detallesCot = await PolizaModel.obtenerDetallesCotizacion(full.cotizacion_id).catch(() => []);
    }

    const [docsRows] = await db.query(
      `SELECT id, tipo_documento, integrante_index, nombre_original, tipo_mime, fecha_subida, public_hash
       FROM poliza_documentos WHERE poliza_id = ?
       ORDER BY integrante_index IS NULL DESC, integrante_index, tipo_documento`,
      [poliza.id]
    );

    const personaDe = (idx) => {
      if (idx === null || idx === undefined) return `${dp.nombre || ''} ${dp.apellido || ''}`.trim() || 'Titular';
      const i = integrantes[idx];
      return i ? `${i.nombre || ''} ${i.apellido || ''}`.trim() || `Integrante ${Number(idx) + 1}` : `Integrante ${Number(idx) + 1}`;
    };

    // Rechazo: el cliente lo ve como "en revisión final". No se le expone el
    // estado real, ni el motivo, ni se le piden documentos.
    const rechazada = poliza.estado === 'venta_rechazada' || poliza.estado === 'rechazada';

    return res.status(200).json({
      numero_poliza: poliza.numero_poliza,
      estado: rechazada ? 'back_office' : poliza.estado,
      estado_label: autogestionNotificaciones.estadoLabelCliente(poliza.estado),
      motivo: rechazada ? null : (poliza.motivo_cambio_estado || null),
      actualizado_at: poliza.fecha_cambio_estado || null,
      creado_at: full?.created_at || null,
      cotizacion: full
        ? {
            plan_nombre: full.plan_nombre || null,
            total_final: full.total_final,
            total_bruto: full.total_bruto,
            total_descuento_aporte: full.total_descuento_aporte,
            total_descuento_promocion: full.total_descuento_promocion,
            medio_pago: full.medio_pago ?? null,
            descuento_medio_pago: full.descuento_medio_pago ?? null,
            tipo_afiliacion: full.tipo_afiliacion_nombre || null,
            detalles: (detallesCot || []).map((d) => ({
              persona: d.persona,
              vinculo: d.vinculo,
              edad: d.edad,
              tipo_afiliacion: d.tipo_afiliacion_nombre || null,
              precio_base: d.precio_base,
              descuento_aporte: d.descuento_aporte,
              descuento_promocion: d.descuento_promocion,
              precio_final: d.precio_final,
            })),
          }
        : null,
      solicitud: {
        datos_personales: dp,
        integrantes,
        referencias: full?.referencias || parseJsonSafe(poliza.referencias, []),
        declaracion_salud: full?.declaracion_salud || {},
      },
      documentos_cargados: (docsRows || []).map((d) => ({
        id: d.id,
        tipo_documento: tipoDocumentoDesdeDb(d.tipo_documento),
        tipo_label: DOC_TIPO_LABEL[tipoDocumentoDesdeDb(d.tipo_documento)] || d.tipo_documento,
        integrante_index: d.integrante_index,
        persona: personaDe(d.integrante_index),
        nombre_archivo: d.nombre_original,
        tipo_mime: d.tipo_mime,
        subido_at: d.fecha_subida,
        public_hash: d.public_hash,
      })),
      documentos_faltantes: rechazada ? [] : await faltantesDePoliza(poliza),
    });
  } catch (error) {
    console.error('❌ Error en clientes/polizas/estado:', error);
    return res.status(500).json({ message: 'Error en el servidor.', code: 'INTERNAL_ERROR' });
  }
};

const subirDocumentoPolizaEstado = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No se recibió ningún archivo.', code: 'NO_FILE' });
    }
    const poliza = await resolverPolizaDesdeToken(req, res);
    if (!poliza) return;

    const { tipo_documento, integrante_index } = req.body;
    if (!TIPOS_DOCUMENTO_VALIDOS.includes(tipo_documento)) {
      return res.status(400).json({ message: 'Tipo de documento inválido.', code: 'MISSING_FIELDS' });
    }

    await guardarYReconciliarDocumento({
      polizaId: poliza.id,
      file: req.file,
      tipoDocumento: tipo_documento,
      integranteIndex: normalizarIntegranteIndex(integrante_index),
    });

    return res.status(201).json({ documentos_faltantes: await faltantesDePoliza(poliza) });
  } catch (error) {
    console.error('❌ Error en clientes/polizas/estado/documentos:', error);
    return res.status(500).json({ message: 'Error en el servidor.', code: 'INTERNAL_ERROR' });
  }
};

// ── Borrador de póliza (autogestión) ────────────────────────────────────────
// El formulario de /autogestion/poliza se guarda en el servidor mientras la
// persona lo completa (datos + fotos), uno por cliente. Ver
// migrations/20260914_create_polizas_borrador.sql y models/clientes/polizaBorradorModel.

const SLOT_BORRADOR_REGEX =
  /^(titular:(dni_frente|dni_dorso|recibo_sueldo)|int:[A-Za-z0-9_-]{1,60}:(dni_frente|dni_dorso|recibo_sueldo))$/;
const DIR_DOCUMENTOS_POLIZA = path.join(__dirname, '../../uploads/polizas/documentos');

// La cotización del borrador puede no existir más (recotizar regenera todas).
async function borradorCotizacionDelCliente(cliente, cotizacionId) {
  if (!cotizacionId || !cliente.prospecto_id) return null;
  const [rows] = await db.query(
    `SELECT c.id, pl.nombre AS plan_nombre FROM cotizaciones c LEFT JOIN planes pl ON pl.id = c.plan_id
     WHERE c.id = ? AND c.prospecto_id = ? LIMIT 1`,
    [cotizacionId, cliente.prospecto_id]
  );
  return rows[0] || null;
}

const documentoBorradorPublico = (d) => ({
  id: d.id,
  slot: d.slot,
  nombre_original: d.nombre_original,
  tipo_mime: d.tipo_mime,
  tamano_bytes: d.tamano_bytes,
});

async function borradorResumen(cliente) {
  const borrador = await PolizaBorradorModel.obtenerPorCliente(cliente.id);
  if (!borrador) return null;
  const cot = await borradorCotizacionDelCliente(cliente, borrador.cotizacion_id);
  return {
    progreso: borrador.progreso,
    updated_at: borrador.updated_at,
    cotizacion_id: cot ? cot.id : null,
    plan_nombre: cot ? cot.plan_nombre : null,
  };
}

const borradorObtener = async (req, res) => {
  try {
    if (req.query.resumen) {
      return res.status(200).json({ borrador: await borradorResumen(req.cliente) });
    }
    const borrador = await PolizaBorradorModel.obtenerPorCliente(req.cliente.id);
    if (!borrador) return res.status(200).json({ borrador: null });
    const [docs, cot] = await Promise.all([
      PolizaBorradorModel.listarDocumentos(borrador.id),
      borradorCotizacionDelCliente(req.cliente, borrador.cotizacion_id),
    ]);
    return res.status(200).json({
      borrador: {
        cotizacion_id: cot ? cot.id : null,
        progreso: borrador.progreso,
        updated_at: borrador.updated_at,
        datos: borrador.datos,
        documentos: docs.map(documentoBorradorPublico),
      },
    });
  } catch (error) {
    console.error('❌ Error en clientes/borrador (obtener):', error);
    return res.status(500).json({ message: 'Error en el servidor.', code: 'INTERNAL_ERROR' });
  }
};

// Avance por sección que calcula el form (progreso.ts → detalleProgresoPoliza),
// para el backoffice. Sólo secciones conocidas y números acotados.
const SECCIONES_PROGRESO = ['datos', 'integrantes', 'salud', 'confirmacion', 'documentos'];

function sanitizarProgresoDetalle(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const entero = (v, max) => Math.max(0, Math.min(max, Math.round(Number(v) || 0)));
  const detalle = {};
  for (const seccion of SECCIONES_PROGRESO) {
    const s = raw[seccion];
    if (!s || typeof s !== 'object') continue;
    const total = entero(s.total, 10000);
    detalle[seccion] = { hechos: Math.min(entero(s.hechos, 10000), total), total, porcentaje: entero(s.porcentaje, 100) };
  }
  return Object.keys(detalle).length > 0 ? detalle : null;
}

const borradorGuardar = async (req, res) => {
  try {
    const { cotizacion_id, datos, progreso, progreso_detalle } = req.body || {};
    if (!datos || typeof datos !== 'object' || Array.isArray(datos)) {
      return res.status(400).json({ message: 'Datos incompletos.', code: 'MISSING_FIELDS' });
    }
    // Con la solicitud ya generada no se reabre un borrador (p.ej. una pestaña
    // vieja que sigue autoguardando).
    if (await polizaVigenteDeProspecto(req.cliente.prospecto_id)) {
      return res.status(409).json({ message: 'La solicitud ya fue generada.', code: 'POLIZA_YA_EXISTE' });
    }
    const cot = await borradorCotizacionDelCliente(req.cliente, cotizacion_id);
    const borrador = await PolizaBorradorModel.guardar(req.cliente.id, {
      cotizacionId: cot ? cot.id : null,
      datos,
      progreso: Math.max(0, Math.min(100, Math.round(Number(progreso) || 0))),
      progresoDetalle: sanitizarProgresoDetalle(progreso_detalle),
      paso: [1, 2, 3, 4].includes(Number(datos.step)) ? Number(datos.step) : null,
    });
    return res.status(200).json({ progreso: borrador.progreso, updated_at: borrador.updated_at });
  } catch (error) {
    console.error('❌ Error en clientes/borrador (guardar):', error);
    return res.status(500).json({ message: 'Error en el servidor.', code: 'INTERNAL_ERROR' });
  }
};

const borradorDescartar = async (req, res) => {
  try {
    await PolizaBorradorModel.eliminarPorCliente(req.cliente.id);
    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error('❌ Error en clientes/borrador (descartar):', error);
    return res.status(500).json({ message: 'Error en el servidor.', code: 'INTERNAL_ERROR' });
  }
};

const borradorSubirDocumento = async (req, res) => {
  const descartarUpload = () => req.file && fs.promises.unlink(req.file.path).catch(() => {});
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No se recibió ningún archivo.', code: 'NO_FILE' });
    }
    const { slot, cotizacion_id } = req.body || {};
    if (!SLOT_BORRADOR_REGEX.test(String(slot || ''))) {
      descartarUpload();
      return res.status(400).json({ message: 'Documento inválido.', code: 'SLOT_INVALIDO' });
    }
    if (await polizaVigenteDeProspecto(req.cliente.prospecto_id)) {
      descartarUpload();
      return res.status(409).json({ message: 'La solicitud ya fue generada.', code: 'POLIZA_YA_EXISTE' });
    }
    const cot = await borradorCotizacionDelCliente(req.cliente, cotizacion_id);
    const borradorId = await PolizaBorradorModel.asegurar(req.cliente.id, cot ? cot.id : null);
    const doc = await PolizaBorradorModel.guardarDocumento(borradorId, slot, req.file);
    return res.status(201).json({ documento: documentoBorradorPublico(doc) });
  } catch (error) {
    descartarUpload();
    console.error('❌ Error en clientes/borrador/documentos (subir):', error);
    return res.status(500).json({ message: 'Error en el servidor.', code: 'INTERNAL_ERROR' });
  }
};

const borradorVerDocumento = async (req, res) => {
  try {
    const doc = await PolizaBorradorModel.obtenerDocumentoDeCliente(req.cliente.id, parseInt(req.params.id, 10));
    if (!doc || !fs.existsSync(doc.ruta_archivo)) {
      return res.status(404).json({ message: 'Documento no encontrado.', code: 'DOCUMENTO_NOT_FOUND' });
    }
    res.setHeader('Content-Type', doc.tipo_mime);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(doc.nombre_original)}`);
    return res.sendFile(doc.ruta_archivo);
  } catch (error) {
    console.error('❌ Error en clientes/borrador/documentos (ver):', error);
    return res.status(500).json({ message: 'Error en el servidor.', code: 'INTERNAL_ERROR' });
  }
};

const borradorEliminarDocumento = async (req, res) => {
  try {
    const ok = await PolizaBorradorModel.eliminarDocumentoDeCliente(req.cliente.id, parseInt(req.params.id, 10));
    if (!ok) return res.status(404).json({ message: 'Documento no encontrado.', code: 'DOCUMENTO_NOT_FOUND' });
    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error('❌ Error en clientes/borrador/documentos (eliminar):', error);
    return res.status(500).json({ message: 'Error en el servidor.', code: 'INTERNAL_ERROR' });
  }
};

/**
 * Al generar la póliza: mueve los archivos del borrador a poliza_documentos y
 * devuelve los slots adjuntados. Los slots de integrantes se resuelven al
 * índice por id contra form.integrantes; el recibo del titular pasa a ser la
 * constancia de AFIP si es monotributista (igual que el front). Sin errores el
 * borrador se elimina; si algún archivo falla se conserva, para que el front
 * lo baje y lo suba por la vía normal.
 */
async function adjuntarDocumentosDelBorrador(clienteId, polizaId, form) {
  const borrador = await PolizaBorradorModel.obtenerPorCliente(clienteId);
  if (!borrador) return [];
  const docs = await PolizaBorradorModel.listarDocumentos(borrador.id);
  const integrantes = Array.isArray(form?.integrantes) ? form.integrantes : [];
  const tipoAfiliacion = String(form?.datos_personales?.tipo_afiliacion ?? '');
  const extraTitular = tipoAfiliacion === '2' ? 'recibo_sueldo' : tipoAfiliacion === '3' ? 'constancia_afip' : null;
  await fs.promises.mkdir(DIR_DOCUMENTOS_POLIZA, { recursive: true });

  const adjuntados = [];
  let errores = 0;
  for (const d of docs) {
    const [duenio, parte1, parte2] = d.slot.split(':');
    let tipoDocumento = null;
    let integranteIndex = null;
    if (duenio === 'titular') {
      tipoDocumento = parte1 === 'recibo_sueldo' ? extraTitular : parte1;
    } else {
      integranteIndex = integrantes.findIndex((i) => String(i?.id) === parte1);
      // El recibo de un integrante sólo aplica al cónyuge (igual que el form).
      const aplica =
        integranteIndex !== -1 &&
        (parte2 !== 'recibo_sueldo' || integrantes[integranteIndex]?.vinculo === 'pareja/conyuge');
      tipoDocumento = aplica ? parte2 : null;
    }
    // Documento que ya no corresponde al form enviado: se descarta con el borrador.
    if (!tipoDocumento) continue;

    const destino = path.join(DIR_DOCUMENTOS_POLIZA, d.nombre_archivo);
    try {
      await fs.promises.rename(d.ruta_archivo, destino);
    } catch (e) {
      errores++;
      console.error(`⚠️ No se pudo mover el documento ${d.id} del borrador:`, e.message);
      continue;
    }
    try {
      await guardarYReconciliarDocumento({
        polizaId,
        file: {
          originalname: d.nombre_original,
          filename: d.nombre_archivo,
          path: destino,
          mimetype: d.tipo_mime,
          size: d.tamano_bytes,
        },
        tipoDocumento,
        integranteIndex,
      });
      await db.query('DELETE FROM polizas_borrador_documentos WHERE id = ?', [d.id]);
      adjuntados.push(d.slot);
    } catch (e) {
      errores++;
      console.error(`⚠️ No se pudo adjuntar el documento ${d.id} del borrador:`, e.message);
      await fs.promises.rename(destino, d.ruta_archivo).catch(() => {});
    }
  }

  if (errores === 0) await PolizaBorradorModel.eliminarPorCliente(clienteId);
  return adjuntados;
}

module.exports = {
  listarLocalidades,
  listarMediosPago,
  borradorObtener,
  borradorGuardar,
  borradorDescartar,
  borradorSubirDocumento,
  borradorVerDocumento,
  borradorEliminarDocumento,
  iniciar,
  reenviarCodigo,
  validarCodigo,
  accesoDirecto,
  consultarSolicitud,
  validarConsulta,
  me,
  cotizar,
  getCotizaciones,
  preferenciaEntrega,
  crearPoliza,
  terminosCondiciones,
  subirDocumentoPoliza,
  polizaEstado,
  subirDocumentoPolizaEstado,
  continuar,
};
