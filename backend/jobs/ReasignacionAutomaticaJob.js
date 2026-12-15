const cron = require('node-cron');
const ReAsignacionAutomatica = require('../models/ReAsignacionAutomatica');
const DistribucionRoundRobin = require('../models/admin/distribucionRoundRobinModel');
const Holidays = require('../utils/holidays');

class ReasignacionAutomaticaJob {
  static iniciar() {
    // Ejecutar cada 4 horas en días laborales (L-V)
    const job = cron.schedule('0 */4 * * 1-5', async () => {
      console.log('🔔 CRON TRIGGER - Iniciando ejecución de reasignaciones automáticas');
      console.log(`   Hora: ${new Date().toLocaleString('es-AR')}`);
      try {
        await this.ejecutarReasignaciones();
      } catch (error) {
        console.error('❌ Error en job de reasignación automática:', error);
        console.error('   Stack:', error.stack);
      }
    }, { timezone: 'America/Argentina/Buenos_Aires' });

    console.log('✅ Job de reasignación automática iniciado (cada 4 horas)');
    console.log(`   Próxima ejecución programada: cada 4 horas en punto (L-V)`);
    console.log(`   Horarios: 00:00, 04:00, 08:00, 12:00, 16:00, 20:00`);
    return job;
  }

  static async ejecutarReasignaciones() {
    const inicio = new Date();
    let reasignacionesRealizadas = 0;
    let errores = 0;

    try {
      // Defensa adicional: evitar ejecución fuera de días/horarios hábiles
      const now = new Date();
      const day = now.getDay(); // 0=Domingo, 6=Sábado
      const hour = now.getHours();
      if (day === 0 || day === 6 || hour < 9 || hour > 18) {
        console.log('⏸️ Fuera de días/horario hábil (L-V 9-18hs). Se omite ejecución automática.');
        return;
      }

      // Evitar correr en feriados nacionales (Argentina)
      const feriado = await Holidays.isHoliday(now);
      if (feriado) {
        console.log(`⏸️ Hoy es feriado nacional (${feriado.localName || feriado.name}). Se omite ejecución automática.`);
        return;
      }

      // 1. Obtener prospectos sin actividad por 4+ horas
      const prospectosSinActividad = await ReAsignacionAutomatica.obtenerProspectosSinActividad();

      console.log(`📊 Prospectos sin actividad encontrados: ${prospectosSinActividad.length}`);

      for (const prospecto of prospectosSinActividad) {
        try {
          // 2. Obtener vendedor por round-robin 3-2-1
          let vendedorSeleccionado = null;
          let nombreVendedor = '';

          try {
            const vendedorRR = await DistribucionRoundRobin.getNextVendedor();
            // Si el round-robin devuelve el mismo vendedor que se reasigna, hacer fallback
            if (vendedorRR && vendedorRR.id !== prospecto.id_vendedor) {
              vendedorSeleccionado = vendedorRR;
              nombreVendedor = `${vendedorRR.first_name} ${vendedorRR.last_name}`;
              console.log(`🔄 Round-robin 3-2-1 → ${nombreVendedor} (${vendedorRR.categoria_nombre || 'sin categoría'})`);
            } else {
              // Fallback: menor carga (excluye al vendedor actual)
              console.warn(`⚠️ Round-robin devolvió el mismo vendedor, usando fallback por menor carga`);
              const fallback = await ReAsignacionAutomatica.obtenerVendedorDisponible(prospecto.id_vendedor);
              if (fallback) {
                vendedorSeleccionado = fallback;
                nombreVendedor = fallback.nombre;
              }
            }
          } catch (rrError) {
            console.warn(`⚠️ Error en round-robin (${rrError.message}), usando fallback por menor carga`);
            const fallback = await ReAsignacionAutomatica.obtenerVendedorDisponible(prospecto.id_vendedor);
            if (fallback) {
              vendedorSeleccionado = fallback;
              nombreVendedor = fallback.nombre;
            }
          }

          if (!vendedorSeleccionado) {
            console.warn(`⚠️ No hay vendedor disponible para prospecto ${prospecto.id_prospecto}`);
            errores++;
            continue;
          }

          // 3. Reasignar prospecto
          await ReAsignacionAutomatica.reasignarProspecto(
            prospecto.id_prospecto,
            vendedorSeleccionado.id,
            prospecto.id_vendedor,
            `Sin actividad durante ${Math.floor(prospecto.minutos_sin_actividad / 60)}hrs`,
            'automatica'
          );

          reasignacionesRealizadas++;
          console.log(
            `✅ Prospecto ${prospecto.id_prospecto} (${prospecto.nombre} ${prospecto.apellido}) ` +
            `reasignado a ${nombreVendedor}`
          );
        } catch (error) {
          console.error(`❌ Error reasignando prospecto ${prospecto.id_prospecto}:`, error.message);
          errores++;
        }
      }

      const duracion = new Date() - inicio;
      console.log(
        `\n📈 REPORTE DE REASIGNACIONES:\n` +
        `   Reasignaciones realizadas: ${reasignacionesRealizadas}\n` +
        `   Errores: ${errores}\n` +
        `   Tiempo total: ${duracion}ms\n`
      );
    } catch (error) {
      console.error('Error crítico en reasignación automática:', error);
    }
  }

  // Método para ejecutar reasignaciones de forma manual (para testing)
  static async ejecutarManual() {
    console.log('🔄 Ejecutando reasignaciones manuales...');
    return this.ejecutarReasignaciones();
  }
}

module.exports = ReasignacionAutomaticaJob;
