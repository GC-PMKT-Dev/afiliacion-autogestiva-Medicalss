import api from '@/lib/api'
import { API_URL } from '@/lib/config'
import type { Poliza } from './types'

// Acciones de firma electrónica (VaFirma) del backoffice, mismas llamadas que
// los botones de Producción (BotonConsultarEstadoFirma, BotonesEliminarFirma,
// BotonDescargarPolizaFirmada). El envío a firma está en page.tsx.

export const numeroPoliza = (p: Pick<Poliza, 'id' | 'numero_poliza' | 'numero_poliza_oficial'>) =>
  p.numero_poliza_oficial || p.numero_poliza || `POL-${p.id}`

/** Mensaje legible de un error de axios (también cuando la respuesta es un Blob). */
export async function mensajeError(err: any, fallback: string): Promise<string> {
  const data = err?.response?.data
  if (data instanceof Blob) {
    try {
      const json = JSON.parse(await data.text())
      return json.error || json.message || fallback
    } catch {
      return fallback
    }
  }
  return data?.error || data?.message || err?.message || fallback
}

function descargarBlob(blob: Blob, nombre: string) {
  const url = window.URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nombre
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  window.URL.revokeObjectURL(url)
}

/** Consulta a VaFirma en el momento y devuelve el estado local actualizado. */
export async function consultarEstadoFirma(polizaId: number): Promise<string | null> {
  try {
    const { data } = await api.get(`${API_URL}/vafirma/estado/${polizaId}`, { params: { _t: Date.now() } })
    if (!data?.success) throw new Error(data?.error || 'No se pudo consultar el estado de firma')
    return data.data?.estadoLocal ?? null
  } catch (err) {
    throw new Error(await mensajeError(err, 'Error al consultar el estado de firma'))
  }
}

/** Expira las solicitudes pendientes (no borra firmas) para poder enviar una nueva. */
export async function reenviarSolicitudFirma(polizaId: number) {
  try {
    const { data } = await api.delete(`${API_URL}/vafirma/solicitud/${polizaId}`)
    if (data?.success === false) throw new Error(data?.error || 'No se pudo completar')
  } catch (err) {
    throw new Error(await mensajeError(err, 'No se pudo reenviar la solicitud de firma'))
  }
}

/** Elimina el documento firmado de VaFirma y de la base para generar una nueva versión. */
export async function eliminarDocumentoFirmado(polizaId: number, docUUID?: string | null) {
  try {
    const { data } = await api.delete(`${API_URL}/vafirma/documento-firmado/${polizaId}`, {
      params: docUUID ? { docUUID } : undefined,
    })
    if (data?.success === false) throw new Error(data?.error || 'No se pudo eliminar el documento firmado')
  } catch (err) {
    throw new Error(await mensajeError(err, 'No se pudo eliminar el documento firmado'))
  }
}

export async function descargarPolizaFirmada(poliza: Poliza) {
  try {
    const { data } = await api.get(`${API_URL}/vafirma/descargar-firmada/${poliza.id}`, { responseType: 'blob' })
    if (!(data as Blob).size) throw new Error('El archivo descargado está vacío')
    descargarBlob(data as Blob, `Poliza_${numeroPoliza(poliza)}_Firmada.pdf`)
  } catch (err) {
    throw new Error(await mensajeError(err, 'No se pudo descargar la póliza firmada'))
  }
}
