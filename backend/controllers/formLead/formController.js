const FormLead = require('../../models/formLead/formModel');
const db = require('../../config/db');
const NotificationsService = require('../../services/notificationsService');
const GoogleSheetsService = require('../../services/googleSheetsService');
const DuplicadosService = require('../../services/DuplicadosService');
const ReAsignacionAutomatica = require('../../models/ReAsignacionAutomatica');

const determinarTipoGrupoFamiliar = (familiares) => {
  if (!familiares || familiares.length === 0) return "INDIVIDUAL";
  const tienePareja = familiares.some(f => f.vinculo === "pareja/conyuge");
  if (tienePareja) return "CÓNYUGE";
  const tieneHijo = familiares.some(f => f.vinculo === "hijo/a");
  if (tieneHijo) return "HIJO";
  const tieneFamiliarCargo = familiares.some(f => f.vinculo === "familiar a cargo");
  if (tieneFamiliarCargo) return "FAMILIAR A CARGO";
  return "INDIVIDUAL";
};

const createLead = async (req, res) => {
  try {
    const data = req.body;

    // --- VALIDACIÓN DE DATOS DEL LEAD Y FAMILIARES ---
    // Validar datos del lead principal
    const erroresLead = FormLead.validarDatosLead(data);

    // Validar familiares si existen
    let erroresFamiliares = [];
    if (Array.isArray(data.familiares) && data.familiares.length > 0) {
      data.familiares.forEach((fam, idx) => {
        const errs = FormLead.validarFamiliar(fam);
        if (errs.length > 0) {
          erroresFamiliares.push(...errs.map(e => `Familiar #${idx + 1}: ${e}`));
        }
      });
    }

    // Si hay errores, devolverlos al frontend
    const todosErrores = [...erroresLead, ...erroresFamiliares];
    if (todosErrores.length > 0) {
      return res.status(400).json({
        message: "Error de validación",
        errores: todosErrores
      });
    }
    // --- FIN VALIDACIÓN ---

    // 1. Crear prospecto
    const prospectoResult = await FormLead.createLead(data);
    
    // Manejar resultado (puede ser ID simple o objeto con metadata de duplicado)
    let prospectoId;
    let esDuplicado = false;
    let motivoDuplicado = null;
    let prospectoOriginalId = null;

    if (typeof prospectoResult === 'object' && prospectoResult.esDuplicado) {
      prospectoId = prospectoResult.id;
      esDuplicado = true;
      motivoDuplicado = prospectoResult.motivoDuplicado;
      prospectoOriginalId = prospectoResult.prospectoOriginalId;
      console.log(`⚠️ Prospecto duplicado creado: ID ${prospectoId} - ${motivoDuplicado}`);
    } else {
      prospectoId = prospectoResult;
    }

    // 2. Guardar familiares si existen
    if (Array.isArray(data.familiares) && data.familiares.length > 0) {
      for (const fam of data.familiares) {
        await FormLead.addFamiliar(prospectoId, fam);
      }
    }

    // 3. Detectar tipo de grupo familiar y guardar en tabla grupos_familiares
    const tipoGrupo = determinarTipoGrupoFamiliar(data.familiares);
    await FormLead.guardarGrupoFamiliar(prospectoId, tipoGrupo);

    // 4. Detectar edad y verificar regla > 65
    const edadTitular = Number(data.edad);
    const esMayor65 = Number.isFinite(edadTitular) && edadTitular > 65;

    // 5. Actualizar estado en prospectos si es mayor de 65
    if (esMayor65) {
      await db.query(
        'UPDATE prospectos SET estado = ? WHERE id = ?',
        ['Fuera de edad', prospectoId]
      );
    }

    // 6. Reglas de asignación: No asignar si es mayor de 65 o es duplicado
    let asignado = false;
    let vendedorId = null;
    let estadoAsignacion = null;

    // No asignar si es mayor de 65 o es duplicado
    if (!esMayor65 && !esDuplicado) {
      vendedorId = await FormLead.autoasignarVendedor(prospectoId, data.estado, data.comentario);
      asignado = true;
      estadoAsignacion = data.estado || 'Lead';
      
      // 📤 ENVIAR NOTIFICACIÓN DE ASIGNACIÓN
      try {
        const prospectoData = {
          id: prospectoId,
          nombre: data.nombre,
          apellido: data.apellido,
          numero_contacto: data.numero_contacto,
          estado: estadoAsignacion
        };
        await NotificationsService.notificarAsignacionProspecto(vendedorId, prospectoData);
        console.log(`📱 Notificación de asignación enviada al vendedor ${vendedorId}`);
      } catch (notificationError) {
        console.error('⚠️ Error al enviar notificación de asignación:', notificationError.message);
        // No fallar la creación del prospecto si la notificación falla
      }
    } else if (esDuplicado) {
      // 🔁 Evaluar si el original quedó "sin evolución" y este duplicado puede reingresar como dato nuevo
      const evaluacion = await DuplicadosService.evaluarReingreso(prospectoOriginalId);

      if (evaluacion.reingresable) {
        const nuevoVendedor = await ReAsignacionAutomatica.obtenerVendedorDisponible(evaluacion.idVendedorOriginal);

        if (nuevoVendedor) {
          // visible_refrito = 1: si el prospecto original ya tenía es_reciclado=1, garantiza que
          // esta nueva asignación sea visible de inmediato en el dashboard del nuevo vendedor
          // (ver filtro en prospectoModel.js findAll). Antes quedaba en el default 0 y el lead
          // reingresado se volvía invisible cuando es_reciclado no era 0.
          await db.query(
            `INSERT INTO asignaciones (id_prospecto, id_vendedor, estado, comentario, fecha_estado, visible_refrito)
             VALUES (?, ?, 'Lead', ?, NOW(), 1)`,
            [prospectoId, nuevoVendedor.id, `Reingreso automático - dato repetido sin evolución (${evaluacion.motivo})`]
          );

          const numeroNormalizado = FormLead.normalizarNumeroWhatsApp(data.numero_contacto);
          const [contadorRows] = await db.query(
            'SELECT COALESCE(MAX(veces_reciclado), 0) + 1 AS contador FROM prospectos WHERE numero_contacto = ?',
            [numeroNormalizado]
          );
          const vecesReciclado = contadorRows[0].contador;

          // No se marca es_reciclado para que el lead se vea de inmediato en el dashboard
          // del vendedor (como dato nuevo) en vez de quedar en la cola de refritos.
          await db.query(
            'UPDATE prospectos SET estado = ?, veces_reciclado = ? WHERE id = ?',
            ['Lead', vecesReciclado, prospectoId]
          );

          await db.query(
            `INSERT INTO reasignacion_auditoria (id_prospecto, id_vendedor_anterior, id_vendedor_nuevo, motivo, razon_automatica)
             VALUES (?, ?, ?, ?, ?)`,
            [prospectoId, evaluacion.idVendedorOriginal, nuevoVendedor.id, 'Reingreso automático de dato repetido', evaluacion.motivo]
          );

          asignado = true;
          vendedorId = nuevoVendedor.id;
          estadoAsignacion = 'Lead';

          try {
            await NotificationsService.notificarAsignacionProspecto(vendedorId, {
              id: prospectoId,
              nombre: data.nombre,
              apellido: data.apellido,
              numero_contacto: data.numero_contacto,
              estado: 'Lead'
            });
          } catch (notificationError) {
            console.error('⚠️ Error al enviar notificación de reingreso:', notificationError.message);
          }

          console.info(`Prospecto ${prospectoId} reingresado como dato nuevo y asignado a vendedor ${vendedorId}: ${evaluacion.motivo}`);
        } else {
          estadoAsignacion = 'Dato repetido';
          console.warn(`Prospecto ${prospectoId} era reingresable pero no hay vendedores disponibles - queda como Dato repetido`);
        }
      } else {
        estadoAsignacion = 'Dato repetido';
        console.info(`Prospecto ${prospectoId} marcado como duplicado: ${motivoDuplicado} - ${evaluacion.motivo}`);
      }
    } else {
      console.info(`Prospecto ${prospectoId} con edad ${edadTitular} no será autoasignado por regla (>65).`);
    }

    // 7. Generar cotización automática (SIEMPRE, excepto si > 65)
    let cotizado = false;
    if (!esMayor65) {
      await FormLead.cotizarLead(prospectoId);
      cotizado = true;
    } else {
      console.info(`Prospecto ${prospectoId} con edad ${edadTitular} no será cotizado por regla (>65).`);
    }

    // ℹ️ RECOPILAR TODAS LAS ADVERTENCIAS (del modelo + middleware)
    const advertenciasModelo = await FormLead.validarDuplicados(data.correo, data.numero_contacto);
    const advertenciasMiddleware = req.duplicateWarnings || [];
    const todasAdvertencias = [...advertenciasMiddleware, ...advertenciasModelo];

    const message = esDuplicado
      ? (asignado
        ? "Lead creado y cotizado correctamente (dato repetido reingresado y reasignado por falta de evolución del original)."
        : "Lead creado y cotizado correctamente (marcado como 'Dato repetido' - sin asignación de vendedor).")
      : esMayor65
      ? "Lead creado correctamente (sin asignación ni cotización por edad > 65)."
      : "Lead creado, asignado y cotizado correctamente";

    // 📊 SINCRONIZAR CON GOOGLE SHEETS (origen: Formulario Web)
    try {
      await GoogleSheetsService.agregarProspecto(prospectoId);
      console.log(`📊 Prospecto ${prospectoId} sincronizado con Google Sheets [Formulario Web]`);
    } catch (sheetsError) {
      console.error('⚠️ Error sincronizando con Google Sheets:', sheetsError.message);
      // No fallar la creación del prospecto si la sincronización falla
    }

    res.status(201).json({
      message,
      prospectoId,
      asignado,
      cotizado,
      esDuplicado,
      motivoDuplicado,
      estadoAsignacion,
      advertencias: todasAdvertencias.length > 0 ? todasAdvertencias : null
    });
  } catch (error) {
    console.error("Error al crear lead:", error);
    // Si el error es de validación lanzado desde el modelo
    if (error.errores && Array.isArray(error.errores)) {
      return res.status(400).json({
        message: "Error de validación",
        errores: error.errores
      });
    }
    res.status(500).json({ message: "Error al crear el lead" });
  }
};

const getCotizaciones = async (req, res) => {
  try {
    const { id } = req.params;
    const cotizaciones = await FormLead.getCotizacionesByProspecto(id);
    res.status(200).json(cotizaciones);
  } catch (error) {
    console.error("Error al obtener cotizaciones:", error);
    res.status(500).json({ message: "Error al obtener las cotizaciones." });
  }
};

// 📞 Registrar preferencia de entrega de cotización
const registrarPreferenciaEntrega = async (req, res) => {
  try {
    const { id } = req.params;
    const { canal, numero_contacto, correo } = req.body;

    // Validar canal
    const canalesValidos = ['email', 'llamada', 'whatsapp'];
    if (!canal || !canalesValidos.includes(canal)) {
      return res.status(400).json({ message: "Canal de entrega no válido" });
    }

    // Validar que existe el prospecto
    const [prospecto] = await db.query('SELECT id, nombre, apellido FROM prospectos WHERE id = ?', [id]);
    if (!prospecto || prospecto.length === 0) {
      return res.status(404).json({ message: "Prospecto no encontrado" });
    }

    await FormLead.registrarPreferenciaEntrega(id, canal, numero_contacto, correo);

    console.log(`📋 Preferencia de entrega registrada - Prospecto: ${prospecto[0].nombre} ${prospecto[0].apellido}, Canal: ${canal}`);

    res.status(200).json({
      message: "Preferencia de entrega registrada exitosamente",
      canal,
      prospecto_id: id
    });
  } catch (error) {
    console.error("Error al registrar preferencia de entrega:", error);
    res.status(500).json({ message: "Error al registrar la preferencia de entrega" });
  }
};

module.exports = { createLead, getCotizaciones, registrarPreferenciaEntrega };