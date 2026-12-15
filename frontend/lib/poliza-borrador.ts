// Borrador server-side del formulario de póliza (/autogestion/poliza). Uno por
// cliente: datos del form + archivos (DNI, recibo, constancia), guardados en
// polizas_borrador / polizas_borrador_documentos. Reemplaza al autoguardado
// local (localStorage + IndexedDB), que no cruzaba dispositivos y podía perder
// las fotos. Backend: clientesController.borrador*.

import { useSyncExternalStore } from 'react'
import apiCliente from './api-cliente'
import { ENDPOINTS } from './config'

/** Documento ya guardado en el borrador del servidor. */
export interface DocRemoto {
  remoto: true
  id: number
  nombre: string
  mime: string
  tamano: number
}

/**
 * Valor de un campo de documento: archivo local todavía no guardado (se está
 * subiendo o falló), documento guardado en el servidor, o vacío.
 */
export type DocValor = File | DocRemoto | null

export const esDocRemoto = (v: DocValor | undefined): v is DocRemoto =>
  !!v && !(v instanceof File) && (v as DocRemoto).remoto === true

/** Versión del formato de `datos`. 2 = la DDJJ de salud arranca sin responder. */
export const POLIZA_BORRADOR_VERSION = 2

export interface BorradorDocumentoApi {
  id: number
  slot: string
  nombre_original: string
  tipo_mime: string
  tamano_bytes: number
}

export interface BorradorApi {
  /** null si la cotización con la que se editó ya no existe (se recotizó). */
  cotizacion_id: number | null
  progreso: number
  updated_at: string
  datos: { version?: number; step?: number; [k: string]: unknown }
  documentos: BorradorDocumentoApi[]
}

export interface BorradorResumen {
  progreso: number
  updated_at: string
  cotizacion_id: number | null
  plan_nombre: string | null
}

const BASE = `${ENDPOINTS.CLIENTES}/borrador`

export const docRemotoDesdeApi = (d: BorradorDocumentoApi): DocRemoto => ({
  remoto: true,
  id: d.id,
  nombre: d.nombre_original,
  mime: d.tipo_mime,
  tamano: d.tamano_bytes,
})

export async function obtenerBorrador(): Promise<BorradorApi | null> {
  const { data } = await apiCliente.get<{ borrador: BorradorApi | null }>(BASE)
  return data?.borrador ?? null
}

/** Sólo porcentaje, fecha y plan (para avisos en /continuar y el cotizador). */
export async function obtenerResumenBorrador(): Promise<BorradorResumen | null> {
  const { data } = await apiCliente.get<{ borrador: BorradorResumen | null }>(BASE, { params: { resumen: 1 } })
  return data?.borrador ?? null
}

export async function guardarBorrador(payload: {
  cotizacion_id: number | null
  datos: Record<string, unknown>
  progreso: number
  /** Avance por sección (progreso.ts → detalleProgresoPoliza), para el backoffice. */
  progreso_detalle?: Record<string, { hechos: number; total: number; porcentaje: number }>
}): Promise<void> {
  await apiCliente.put(BASE, payload)
}

export async function descartarBorrador(): Promise<void> {
  await apiCliente.delete(BASE)
}

export async function subirDocumentoBorrador(slot: string, file: File, cotizacionId: number | null): Promise<DocRemoto> {
  const fd = new FormData()
  fd.append('documento', file)
  fd.append('slot', slot)
  if (cotizacionId) fd.append('cotizacion_id', String(cotizacionId))
  const { data } = await apiCliente.post<{ documento: BorradorDocumentoApi }>(`${BASE}/documentos`, fd)
  return docRemotoDesdeApi(data.documento)
}

export async function eliminarDocumentoBorrador(id: number): Promise<void> {
  await apiCliente.delete(`${BASE}/documentos/${id}`)
}

// La vista previa se pide con el token del cliente (un <img src> directo no lo
// manda) y se cachea como object URL por id de documento.
const urlCache = new Map<number, Promise<string>>()

export function urlDocumentoBorrador(id: number): Promise<string> {
  let url = urlCache.get(id)
  if (!url) {
    url = apiCliente
      .get(`${BASE}/documentos/${id}`, { responseType: 'blob' })
      .then(({ data }) => URL.createObjectURL(data as Blob))
    url.catch(() => urlCache.delete(id))
    urlCache.set(id, url)
  }
  return url
}

// Estado de subida de cada archivo local, para que FileField muestre
// "Guardando…" / "No se pudo guardar" sin pasar props por todos los pasos.
type EstadoSubida = 'subiendo' | 'error'
const estadosSubida = new WeakMap<File, EstadoSubida>()
const suscriptores = new Set<() => void>()
let versionEstados = 0

export function marcarSubida(file: File, estado: EstadoSubida) {
  estadosSubida.set(file, estado)
  versionEstados++
  suscriptores.forEach((fn) => fn())
}

const suscribir = (fn: () => void) => {
  suscriptores.add(fn)
  return () => suscriptores.delete(fn)
}

export function useEstadoSubida(file: File | null): EstadoSubida | null {
  useSyncExternalStore(
    suscribir,
    () => versionEstados,
    () => 0,
  )
  return file ? (estadosSubida.get(file) ?? null) : null
}
