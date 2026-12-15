const db = require('../../config/db');
const crypto = require('crypto');
const validator = require('validator');
const FormLead = require('../formLead/formModel');
const { normalizarNumeroWhatsApp } = FormLead;

const OTP_EXPIRA_MINUTOS = 10;
const OTP_MAX_INTENTOS = 5;
const OTP_BLOQUEO_MINUTOS = 15;
const OTP_REENVIOS_VENTANA_MINUTOS = 10;
const OTP_REENVIOS_MAX_POR_VENTANA = 3;
// Tope diario de envíos de OTP por número (además del rate limiter IP+teléfono y
// del tope por ventana): un teléfono mal tipeado no puede quemar WhatsApp pago
// todo el día. Generoso a propósito — cubre reintentos legítimos.
const OTP_ENVIOS_MAX_POR_DIA = 10;

function hashOtp(codigo) {
  return crypto
    .createHmac('sha256', process.env.CLIENTE_OTP_SECRET)
    .update(String(codigo))
    .digest('hex');
}

function generarCodigoOtp() {
  // 6 dígitos, con ceros a la izquierda si hace falta
  return crypto.randomInt(0, 1000000).toString().padStart(6, '0');
}

function validarDni(dni) {
  return typeof dni === 'string' && /^\d{7,8}$/.test(dni.trim());
}

function fechaSql(date) {
  // 'YYYY-MM-DD HH:mm:ss' — mismo formato que usa el resto del repo (moment().format(...))
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

// Duplicado a propósito de formController.js (privado, no exportado ahí): función
// pura de 6 líneas, no vale la pena forzar una extracción cruzada por esto.
function determinarTipoGrupoFamiliar(familiares) {
  if (!familiares || familiares.length === 0) return 'INDIVIDUAL';
  if (familiares.some((f) => f.vinculo === 'pareja/conyuge')) return 'CÓNYUGE';
  if (familiares.some((f) => f.vinculo === 'hijo/a')) return 'HIJO';
  if (familiares.some((f) => f.vinculo === 'familiar a cargo')) return 'FAMILIAR A CARGO';
  return 'INDIVIDUAL';
}

const ClienteModel = {
  validarDni,
  normalizarTelefono: normalizarNumeroWhatsApp,

  async findByDni(dni) {
    const [rows] = await db.query('SELECT * FROM clientes WHERE dni = ? LIMIT 1', [dni]);
    return rows[0] || null;
  },

  async findById(id) {
    const [rows] = await db.query('SELECT * FROM clientes WHERE id = ? LIMIT 1', [id]);
    return rows[0] || null;
  },

  /**
   * Cuenta de una línea de teléfono: se compara por los últimos 10 dígitos, no
   * por igualdad de string (el mismo número real puede venir con/sin +54 o el 9
   * móvil). Si hubiera varias (datos viejos), la verificada y con prospecto primero.
   */
  async findByLinea(telefono) {
    const linea = String(telefono || '').replace(/\D/g, '').slice(-10);
    if (linea.length < 8) return null;
    const [rows] = await db.query(
      `SELECT * FROM clientes
        WHERE RIGHT(REGEXP_REPLACE(telefono, '[^0-9]', ''), 10) = ?
        ORDER BY telefono_verificado DESC, (prospecto_id IS NOT NULL) DESC, id DESC
        LIMIT 1`,
      [linea]
    );
    return rows[0] || null;
  },

  /**
   * Resuelve el registro `clientes` para un "iniciar" de la landing. El formulario
   * ya no pide DNI: la cuenta se identifica por la LÍNEA DE TELÉFONO, que es lo
   * que se prueba con el código de WhatsApp (el DNI se pide en la solicitud).
   *  - Línea nueva → cuenta nueva (sin DNI).
   *  - Cuenta pendiente de verificación → se actualizan sus datos.
   *  - Cuenta ya verificada → NO se tocan sus datos hasta validar el código (si
   *    no, cualquiera que conozca el número podría cambiarle el nombre). Quien
   *    valida retoma esa cuenta.
   * Un teléfono compartido por familiares pasa a ser una sola cuenta.
   */
  async resolverParaIniciar({ nombre, apellido, telefono, localidad, correo, ip, userAgent }) {
    const nombreEsc = validator.escape(nombre.trim());
    const apellidoEsc = validator.escape(apellido.trim());
    const localidadEsc = validator.escape(localidad.trim());
    // El formato ya se validó en el controller (FormLead.validarDatosLead); acá
    // sólo se normaliza. null cuando no vino: nunca pisa un correo ya guardado.
    const correoLimpio = correo ? String(correo).trim().toLowerCase().slice(0, 150) || null : null;

    const porLinea = await this.findByLinea(telefono);
    if (!porLinea) {
      const [result] = await db.query(
        `INSERT INTO clientes (nombre, apellido, dni, telefono, localidad, correo, ip_registro, user_agent_registro)
         VALUES (?, ?, NULL, ?, ?, ?, ?, ?)`,
        [nombreEsc, apellidoEsc, telefono, localidadEsc, correoLimpio, ip || null, (userAgent || '').slice(0, 255)]
      );
      return { cliente: await this.findById(result.insertId), rechazado: false };
    }
    if (porLinea.telefono_verificado) {
      return { cliente: porLinea, rechazado: false };
    }
    await db.query(
      'UPDATE clientes SET nombre = ?, apellido = ?, telefono = ?, localidad = ?, correo = COALESCE(?, correo) WHERE id = ?',
      [nombreEsc, apellidoEsc, telefono, localidadEsc, correoLimpio, porLinea.id]
    );
    return { cliente: await this.findById(porLinea.id), rechazado: false };
  },

  /**
   * Genera un código OTP nuevo, lo hashea (HMAC-SHA256 + secreto de servidor, nunca
   * texto plano) y lo guarda con expiración corta. Aplica un tope de reenvíos por
   * ventana además del rate limiter por IP (defensa en profundidad).
   * Devuelve el código en texto plano SOLO para que el caller lo mande por WhatsApp;
   * nunca debe loggearse ni devolverse en una response HTTP.
   */
  async generarYGuardarOtp(clienteId) {
    const cliente = await this.findById(clienteId);
    if (!cliente) throw new Error('Cliente no encontrado');

    const ahora = new Date();

    // Tope diario por número. La clave es el teléfono (no el clienteId): sigue al
    // número aunque el cliente corrija su fila. Fecha en UTC: para un límite
    // anti-abuso alcanza — se resetea alrededor de las 21 h hora local.
    const hoy = fechaSql(ahora).slice(0, 10);
    const [enviosHoy] = await db.query(
      'SELECT envios FROM otp_envios_diarios WHERE telefono = ? AND fecha = ?',
      [cliente.telefono, hoy]
    );
    if (enviosHoy[0] && enviosHoy[0].envios >= OTP_ENVIOS_MAX_POR_DIA) {
      const err = new Error(
        'Alcanzaste el máximo de códigos por hoy para este número. Probá nuevamente mañana o comunicate con un asesor.'
      );
      err.code = 'OTP_LIMITE_DIARIO';
      throw err;
    }

    let reenvios = 1;
    const ventanaVigente =
      cliente.otp_reenvios_ventana_inicio &&
      ahora - new Date(cliente.otp_reenvios_ventana_inicio) < OTP_REENVIOS_VENTANA_MINUTOS * 60 * 1000;

    if (ventanaVigente) {
      if (cliente.otp_reenvios >= OTP_REENVIOS_MAX_POR_VENTANA) {
        const err = new Error('Demasiados reenvíos de código. Esperá unos minutos e intentá de nuevo.');
        err.code = 'OTP_REENVIOS_EXCEDIDOS';
        throw err;
      }
      reenvios = cliente.otp_reenvios + 1;
    }

    const codigo = generarCodigoOtp();
    const otpHash = hashOtp(codigo);
    const expiresAt = new Date(ahora.getTime() + OTP_EXPIRA_MINUTOS * 60 * 1000);

    await db.query(
      `UPDATE clientes
       SET otp_hash = ?, otp_expires_at = ?, otp_intentos = 0, otp_lock_until = NULL,
           otp_reenvios = ?, otp_reenvios_ventana_inicio = ?
       WHERE id = ?`,
      [
        otpHash,
        fechaSql(expiresAt),
        reenvios,
        ventanaVigente ? cliente.otp_reenvios_ventana_inicio : fechaSql(ahora),
        clienteId,
      ]
    );

    // Contabiliza el envío para el tope diario por número (upsert atómico).
    await db.query(
      `INSERT INTO otp_envios_diarios (telefono, fecha, envios) VALUES (?, ?, 1)
       ON DUPLICATE KEY UPDATE envios = envios + 1`,
      [cliente.telefono, hoy]
    );

    return { codigo, expiraEnSegundos: OTP_EXPIRA_MINUTOS * 60 };
  },

  /**
   * Valida un código OTP ingresado. Bloqueo por intentos (además del rate limiter
   * por IP) porque el contador vive en la fila del cliente específico: un atacante
   * rotando de IP no lo evita.
   */
  async validarOtp(clienteId, codigoIngresado) {
    const cliente = await this.findById(clienteId);
    if (!cliente) {
      return { ok: false, motivo: 'NOT_FOUND' };
    }

    if (cliente.otp_lock_until && new Date(cliente.otp_lock_until) > new Date()) {
      return { ok: false, motivo: 'BLOQUEADO', lockUntil: cliente.otp_lock_until };
    }

    if (!cliente.otp_hash || !cliente.otp_expires_at || new Date(cliente.otp_expires_at) < new Date()) {
      return { ok: false, motivo: 'EXPIRADO' };
    }

    const hashIngresado = hashOtp(codigoIngresado);
    const bufferGuardado = Buffer.from(cliente.otp_hash, 'hex');
    const bufferIngresado = Buffer.from(hashIngresado, 'hex');
    const coincide =
      bufferGuardado.length === bufferIngresado.length &&
      crypto.timingSafeEqual(bufferGuardado, bufferIngresado);

    if (!coincide) {
      const intentos = cliente.otp_intentos + 1;
      if (intentos >= OTP_MAX_INTENTOS) {
        const lockUntil = new Date(Date.now() + OTP_BLOQUEO_MINUTOS * 60 * 1000);
        await db.query(
          'UPDATE clientes SET otp_intentos = ?, otp_lock_until = ? WHERE id = ?',
          [intentos, fechaSql(lockUntil), clienteId]
        );
        return { ok: false, motivo: 'BLOQUEADO', lockUntil };
      }
      await db.query('UPDATE clientes SET otp_intentos = ? WHERE id = ?', [intentos, clienteId]);
      return { ok: false, motivo: 'CODIGO_INCORRECTO' };
    }

    await db.query(
      `UPDATE clientes
       SET telefono_verificado = 1, telefono_verificado_at = NOW(), estado = 'activo',
           otp_hash = NULL, otp_expires_at = NULL, otp_intentos = 0, otp_lock_until = NULL,
           otp_reenvios = 0, otp_reenvios_ventana_inicio = NULL, ultimo_acceso_at = NOW()
       WHERE id = ?`,
      [clienteId]
    );

    return { ok: true, cliente: await this.findById(clienteId) };
  },

  /**
   * Completa/actualiza el prospecto real a partir de un cliente ya verificado y
   * dispara el motor de cotizaciones existente (FormLead.cotizarLead, sin
   * modificarlo). Primera vez: crea el prospecto (INSERT propio y acotado, ver
   * hallazgo #2 del plan — FormLead.createLead no sirve tal cual porque exige
   * correo y no persiste dni) + autoasigna vendedor. Siguientes veces (cambia
   * composición familiar / tipo de afiliación): actualiza y recotiza, sin tocar
   * origen ni la asignación ya hecha.
   */
  async cotizar(clienteId, { edad, tipo_afiliacion_id, sueldo_bruto, categoria_monotributo, familiares, medio_pago }) {
    const cliente = await this.findById(clienteId);
    if (!cliente) throw new Error('Cliente no encontrado');

    const listaFamiliares = Array.isArray(familiares) ? familiares : [];
    for (const familiar of listaFamiliares) {
      const erroresFamiliar = FormLead.validarFamiliar(familiar);
      if (erroresFamiliar.length > 0) {
        const err = new Error('Error de validación en familiar');
        err.errores = erroresFamiliar;
        throw err;
      }
    }

    const edadNum = Number(edad);
    const esMayor65 = Number.isFinite(edadNum) && edadNum > 65;
    const esNuevo = !cliente.prospecto_id;
    let prospectoId = cliente.prospecto_id;

    if (esNuevo) {
      const [result] = await db.query(
        `INSERT INTO prospectos
           (nombre, apellido, dni, edad, tipo_afiliacion_id, sueldo_bruto, categoria_monotributo, numero_contacto, correo, localidad, origen, estado)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Autogestión Web', ?)`,
        [
          cliente.nombre,
          cliente.apellido,
          cliente.dni,
          edadNum,
          tipo_afiliacion_id,
          sueldo_bruto || null,
          categoria_monotributo || null,
          cliente.telefono,
          cliente.correo || null,
          cliente.localidad,
          esMayor65 ? 'Fuera de edad' : 'Lead',
        ]
      );
      prospectoId = result.insertId;
      await db.query('UPDATE clientes SET prospecto_id = ? WHERE id = ?', [prospectoId, clienteId]);
    } else {
      await db.query(
        `UPDATE prospectos SET edad = ?, tipo_afiliacion_id = ?, sueldo_bruto = ?, categoria_monotributo = ? WHERE id = ?`,
        [edadNum, tipo_afiliacion_id, sueldo_bruto || null, categoria_monotributo || null, prospectoId]
      );
      if (esMayor65) {
        await db.query("UPDATE prospectos SET estado = 'Fuera de edad' WHERE id = ?", [prospectoId]);
      }
      await db.query('DELETE FROM familiares WHERE prospecto_id = ?', [prospectoId]);
      await db.query('DELETE FROM grupos_familiares WHERE prospecto_id = ?', [prospectoId]);
    }

    for (const familiar of listaFamiliares) {
      await FormLead.addFamiliar(prospectoId, familiar);
    }
    await FormLead.guardarGrupoFamiliar(prospectoId, determinarTipoGrupoFamiliar(listaFamiliares));

    let asignado = false;
    // Sin vendedores disponibles el round-robin lanza error. Antes eso cortaba la
    // cotización con un 500 (el prospecto ya estaba creado, así que el reintento
    // funcionaba): ahora el prospecto queda sin asignar y la cotización sigue.
    let vendedorId = null;
    if (esNuevo && !esMayor65) {
      try {
        vendedorId = await FormLead.autoasignarVendedor(prospectoId, 'Lead', 'Alta autogestiva vía landing OTP');
      } catch (asignacionError) {
        console.warn(`⚠️ Prospecto ${prospectoId} sin vendedor asignado (autogestión):`, asignacionError.message);
      }
    }
    if (vendedorId) {
      asignado = true;
      try {
        const NotificationsService = require('../../services/notificationsService');
        await NotificationsService.notificarAsignacionProspecto(vendedorId, {
          id: prospectoId,
          nombre: cliente.nombre,
          apellido: cliente.apellido,
          numero_contacto: cliente.telefono,
          estado: 'Lead',
        });
      } catch (notifError) {
        console.error('⚠️ Error al enviar notificación de asignación (autogestión):', notifError.message);
      }
    }

    let resultados = [];
    if (!esMayor65) {
      resultados = await FormLead.cotizarLead(prospectoId);

      // Descuento por medio de pago (sólo autogestión). cotizarLead insertó las
      // filas a precio de lista; acá se aplica el descuento sobre total_final y
      // los precio_final de detalles, en la DB y en lo que se devuelve al front.
      const { descuentoDeMedioPago } = require('../../config/mediosPagoAutogestion');
      const descuento = await descuentoDeMedioPago(medio_pago);
      if (medio_pago) {
        if (descuento > 0) {
          await db.query(
            `UPDATE cotizaciones
             SET total_final = ROUND(total_final * (1 - ?), 2), medio_pago = ?, descuento_medio_pago = ?
             WHERE prospecto_id = ?`,
            [descuento, medio_pago, descuento, prospectoId]
          );
          await db.query(
            `UPDATE cotizaciones_detalles cd
             JOIN cotizaciones c ON cd.cotizacion_id = c.id
             SET cd.precio_final = ROUND(cd.precio_final * (1 - ?), 2)
             WHERE c.prospecto_id = ?`,
            [descuento, prospectoId]
          );
        } else {
          await db.query(
            'UPDATE cotizaciones SET medio_pago = ?, descuento_medio_pago = 0 WHERE prospecto_id = ?',
            [medio_pago, prospectoId]
          );
        }
        const aplicar = (n) => Math.round(Number(n) * (1 - descuento) * 100) / 100;
        resultados = resultados.map((r) => ({
          ...r,
          medio_pago,
          descuento_medio_pago: descuento,
          total_final: aplicar(r.total_final),
          detalles: (r.detalles || []).map((d) => ({ ...d, precio_final: aplicar(d.precio_final) })),
        }));
      }
    }

    if (esNuevo) {
      try {
        const GoogleSheetsService = require('../../services/googleSheetsService');
        await GoogleSheetsService.agregarProspecto(prospectoId);
      } catch (sheetsError) {
        console.error('⚠️ Error sincronizando con Google Sheets (autogestión):', sheetsError.message);
      }
    }

    await db.query('UPDATE clientes SET ultimo_acceso_at = NOW() WHERE id = ?', [clienteId]);

    return { prospectoId, esMayor65, asignado, resultados };
  },
};

module.exports = ClienteModel;
