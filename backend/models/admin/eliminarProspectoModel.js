const fs = require('fs');
const path = require('path');
const pool = require('../../config/db');

/**
 * Borrado COMPLETO de un prospecto (admin), pensado para testing: deja libre el
 * teléfono para volver a probar el alta con el mismo WhatsApp.
 *
 * En una transacción borra el prospecto y todo lo asociado: pólizas (y sus
 * documentos, historial, envíos, hashes, VaFirma), cupones, cotizaciones,
 * borradores de solicitud, conversaciones (chat de vendedores, chatbot,
 * recontacto), asignaciones y auditorías, historial de acciones, grupo
 * familiar, promociones, la cuenta de autogestión (`clientes`) y lo que va por
 * teléfono (topes de códigos OTP y sesiones del Cober Flow). Si algo falla, no
 * se borra nada. Los archivos subidos (documentos y audios/archivos de WhatsApp)
 * se borran después del commit y sólo si están dentro de backend/uploads.
 */

const UPLOADS = path.resolve(__dirname, '../../uploads');

const ids = (rows, campo = 'id') => rows.map((r) => r[campo]).filter((v) => v !== null && v !== undefined);
const lista = (valores) => (valores.length ? valores : [-1]); // IN () vacío no es SQL válido

async function eliminarProspectoCompleto(prospectoId) {
    const conn = await pool.getConnection();
    const borrados = {};
    let archivos = [];

    // Ejecuta un DELETE y anota cuántas filas borró. Una tabla que no existe en
    // este entorno se saltea; cualquier otro error corta y revierte todo.
    const borrar = async (tabla, sql, params) => {
        try {
            const [r] = await conn.query(sql, params);
            if (r.affectedRows) borrados[tabla] = (borrados[tabla] || 0) + r.affectedRows;
        } catch (err) {
            if (err.code !== 'ER_NO_SUCH_TABLE') throw err;
        }
    };
    const consultar = async (sql, params) => {
        try {
            return (await conn.query(sql, params))[0];
        } catch (err) {
            if (err.code === 'ER_NO_SUCH_TABLE') return [];
            throw err;
        }
    };

    try {
        await conn.beginTransaction();

        const [prospectos] = await conn.query('SELECT id, numero_contacto FROM prospectos WHERE id = ? FOR UPDATE', [prospectoId]);
        if (!prospectos.length) {
            await conn.rollback();
            return null;
        }

        // ── Qué está asociado ───────────────────────────────────────────────
        const clientes = await consultar('SELECT id, telefono FROM clientes WHERE prospecto_id = ?', [prospectoId]);
        const clienteIds = ids(clientes);
        const polizaIds = ids(await consultar('SELECT id FROM polizas WHERE prospecto_id = ?', [prospectoId]));
        const cotizacionIds = ids(await consultar('SELECT id FROM cotizaciones WHERE prospecto_id = ?', [prospectoId]));
        const borradorIds = ids(
            await consultar('SELECT id FROM polizas_borrador WHERE cliente_id IN (?) OR cotizacion_id IN (?)', [
                lista(clienteIds),
                lista(cotizacionIds),
            ]),
        );
        const chatIds = ids(
            await consultar('SELECT id FROM chat_conversaciones_whatsapp WHERE prospecto_id = ? OR poliza_id IN (?)', [
                prospectoId,
                lista(polizaIds),
            ]),
        );
        const chatbotIds = ids(await consultar('SELECT id FROM chatbot_conversaciones WHERE prospecto_id = ?', [prospectoId]));

        // Teléfonos (últimos 10 dígitos: cada tabla los guarda con otro formato).
        const telefonos = [...new Set(
            [prospectos[0].numero_contacto, ...clientes.map((c) => c.telefono)]
                .map((t) => String(t || '').replace(/\D/g, '').slice(-10))
                .filter((t) => t.length === 10),
        )];

        archivos = [
            ...(await consultar('SELECT ruta_archivo FROM poliza_documentos WHERE poliza_id IN (?)', [lista(polizaIds)])),
            ...(await consultar('SELECT ruta_archivo FROM polizas_borrador_documentos WHERE borrador_id IN (?)', [lista(borradorIds)])),
        ].map((r) => r.ruta_archivo).filter(Boolean);

        // Audios y archivos de WhatsApp de la conversación (chat de vendedores y
        // recontacto): se guardan como URL pública /api/uploads/whatsapp/...
        // Las tarjetas de plan (plan-cards/) son compartidas: no se tocan.
        const adjuntos = [
            ...(await consultar('SELECT archivo_url FROM chat_mensajes WHERE conversacion_id IN (?) AND archivo_url IS NOT NULL', [
                lista(chatIds),
            ])),
            ...(await consultar(
                `SELECT archivo_url FROM recontacto_mensajes
                  WHERE archivo_url IS NOT NULL
                    AND conversacion_id IN (SELECT id FROM recontacto_conversaciones WHERE prospecto_id = ?)`,
                [prospectoId],
            )),
        ];
        for (const { archivo_url } of adjuntos) {
            const m = String(archivo_url).match(/\/uploads\/whatsapp\/([^?#]+)/);
            if (!m) continue;
            let relativa;
            try {
                relativa = decodeURIComponent(m[1]);
            } catch {
                continue;
            }
            if (relativa.startsWith('plan-cards/')) continue;
            archivos.push(path.join(UPLOADS, 'whatsapp', relativa));
        }

        // ── Borrado, de las hojas hacia el prospecto ────────────────────────
        await borrar('chat_mensajes', 'DELETE FROM chat_mensajes WHERE conversacion_id IN (?)', [lista(chatIds)]);
        await borrar('chat_estados', 'DELETE FROM chat_estados WHERE conversacion_id IN (?)', [lista(chatIds)]);
        await borrar('chat_conversaciones_whatsapp', 'DELETE FROM chat_conversaciones_whatsapp WHERE id IN (?)', [lista(chatIds)]);

        await borrar('chatbot_mensajes', 'DELETE FROM chatbot_mensajes WHERE conversacion_id IN (?)', [lista(chatbotIds)]);
        await borrar('chatbot_vendedor_mensajes', 'DELETE FROM chatbot_vendedor_mensajes WHERE conversacion_id IN (?)', [lista(chatbotIds)]);
        await borrar('chatbot_conversaciones', 'DELETE FROM chatbot_conversaciones WHERE id IN (?)', [lista(chatbotIds)]);

        await borrar(
            'recontacto_mensajes',
            'DELETE FROM recontacto_mensajes WHERE conversacion_id IN (SELECT id FROM recontacto_conversaciones WHERE prospecto_id = ?)',
            [prospectoId],
        );
        await borrar('recontacto_conversaciones', 'DELETE FROM recontacto_conversaciones WHERE prospecto_id = ?', [prospectoId]);

        for (const tabla of [
            'polizas_vafirma_envios',
            'poliza_documentos',
            'poliza_envios',
            'poliza_estados_historial',
            'poliza_hashes',
            'poliza_historial',
        ]) {
            await borrar(tabla, `DELETE FROM ${tabla} WHERE poliza_id IN (?)`, [lista(polizaIds)]);
        }
        await borrar('polizas', 'DELETE FROM polizas WHERE id IN (?)', [lista(polizaIds)]);

        await borrar('cupones_pago', 'DELETE FROM cupones_pago WHERE prospecto_id = ? OR cotizacion_id IN (?)', [
            prospectoId,
            lista(cotizacionIds),
        ]);
        await borrar('polizas_borrador_documentos', 'DELETE FROM polizas_borrador_documentos WHERE borrador_id IN (?)', [lista(borradorIds)]);
        await borrar('polizas_borrador', 'DELETE FROM polizas_borrador WHERE id IN (?)', [lista(borradorIds)]);
        await borrar('cotizaciones_detalles', 'DELETE FROM cotizaciones_detalles WHERE cotizacion_id IN (?)', [lista(cotizacionIds)]);
        await borrar('cotizaciones', 'DELETE FROM cotizaciones WHERE id IN (?)', [lista(cotizacionIds)]);

        for (const [tabla, columna] of [
            ['asignaciones', 'id_prospecto'],
            ['reasignacion_auditoria', 'id_prospecto'],
            ['historial_acciones', 'id_prospecto'],
            ['familiares', 'prospecto_id'],
            ['grupos_familiares', 'prospecto_id'],
            ['prospectos_promociones', 'prospecto_id'],
            ['preferencias_entrega_cotizacion', 'prospecto_id'],
            ['auditoria_distribucion_roundrobin', 'prospecto_id'],
        ]) {
            await borrar(tabla, `DELETE FROM ${tabla} WHERE ${columna} = ?`, [prospectoId]);
        }

        await borrar('clientes', 'DELETE FROM clientes WHERE id IN (?)', [lista(clienteIds)]);

        // Lo que va por teléfono: así el número puede volver a pedir códigos y
        // arrancar el Cober Flow de cero.
        if (telefonos.length) {
            for (const tabla of ['otp_envios_diarios', 'cober_flow_sesiones']) {
                await borrar(
                    tabla,
                    `DELETE FROM ${tabla} WHERE RIGHT(REGEXP_REPLACE(telefono, '[^0-9]', ''), 10) IN (?)`,
                    [telefonos],
                );
            }
        }

        await borrar('prospectos', 'DELETE FROM prospectos WHERE id = ?', [prospectoId]);

        await conn.commit();
    } catch (err) {
        await conn.rollback().catch(() => {});
        throw err;
    } finally {
        conn.release();
    }

    // Archivos subidos (fuera de la transacción; sólo dentro de backend/uploads).
    let archivosBorrados = 0;
    for (const ruta of archivos) {
        const absoluta = path.resolve(ruta);
        if (!absoluta.startsWith(UPLOADS + path.sep)) continue;
        try {
            await fs.promises.unlink(absoluta);
            archivosBorrados++;
        } catch {
            /* ya no estaba */
        }
    }

    return { borrados, archivos_borrados: archivosBorrados };
}

module.exports = { eliminarProspectoCompleto };
