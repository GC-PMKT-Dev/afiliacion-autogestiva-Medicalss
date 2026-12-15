'use client'

import { useEffect, useRef } from 'react'
import { io, type Socket } from 'socket.io-client'
import { WS_ORIGIN, WS_PATH } from '@/lib/ws-config'
import { getToken } from '@/lib/auth-storage'

/**
 * Estado de firma en tiempo real para las pólizas visibles de un listado, sin
 * recargar ni hacer polling. Mismo contrato que Producción: namespace
 * /notificaciones, rooms `poliza:{id}` y evento `firma:actualizada` que emite
 * el webhook de VaFirma (activeUsersWebSocket.emitFirmaActualizada).
 */
export function useNotificacionesFirmaPolizas(
  polizaIds: (number | string)[],
  onFirmaActualizada: (polizaId: number | string, estado: string) => void,
) {
  const socketRef = useRef<Socket | null>(null)
  const suscritosRef = useRef(new Set<string>())
  const callbackRef = useRef(onFirmaActualizada)

  useEffect(() => {
    callbackRef.current = onFirmaActualizada
  }, [onFirmaActualizada])

  useEffect(() => {
    const token = getToken()
    if (!token) return
    const socket = io(`${WS_ORIGIN}/notificaciones`, {
      path: WS_PATH,
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 5,
    })
    socketRef.current = socket
    // Al conectar (o reconectar) se suscribe a las pólizas visibles.
    socket.on('connect', () => suscritosRef.current.forEach((id) => socket.emit('suscribir_poliza', id)))
    socket.on('firma:actualizada', ({ polizaId, estado }: { polizaId: number | string; estado: string }) => {
      callbackRef.current?.(polizaId, estado)
    })
    return () => {
      socket.disconnect()
      socketRef.current = null
    }
  }, [])

  const clave = polizaIds.map(String).join(',')
  useEffect(() => {
    const nuevos = new Set(clave ? clave.split(',') : [])
    const previos = suscritosRef.current
    const socket = socketRef.current
    if (socket?.connected) {
      nuevos.forEach((id) => !previos.has(id) && socket.emit('suscribir_poliza', id))
      previos.forEach((id) => !nuevos.has(id) && socket.emit('desuscribir_poliza', id))
    }
    suscritosRef.current = nuevos
  }, [clave])
}
