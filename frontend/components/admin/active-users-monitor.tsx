'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { io, type Socket } from 'socket.io-client'
import {
  Circle,
  Clock,
  Heart,
  RefreshCw,
  Signal,
  TriangleAlert,
  UserCheck,
  Users,
  Wifi,
} from 'lucide-react'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/native-select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ENDPOINTS } from '@/lib/config'
import { WS_ORIGIN, WS_PATH } from '@/lib/ws-config'
import { getToken } from '@/lib/auth-storage'
import useHeartbeat from '@/hooks/use-heartbeat'

interface ActiveUser {
  id: number
  first_name: string
  last_name: string
  email: string
  role: number
  role_name: string
  role_color: string
  minutes_since_activity: number
  last_activity_time?: string
  last_activity_date?: string
  last_login_time?: string
  last_login_date?: string
}

interface Statistics {
  summary?: {
    active_today?: number
    enabled_users?: number
  }
}

const MAX_RECONNECT_ATTEMPTS = 3
const RECONNECT_INTERVAL = 3000
const FETCH_THROTTLE_TIME = 5000
const MANUAL_REFRESH_COOLDOWN = 3000

function formatTimeSinceActivity(minutes: number) {
  if (isNaN(minutes) || minutes < 0) return 'Sin datos'
  if (minutes < 1) return 'Ahora mismo'
  if (minutes < 60) return `Hace ${minutes} min`
  const hours = Math.floor(minutes / 60)
  const remainingMinutes = minutes % 60
  if (hours < 24) return `Hace ${hours}h ${remainingMinutes}min`
  const days = Math.floor(hours / 24)
  return `Hace ${days} días`
}

function StatusIndicator({ minutesAgo }: { minutesAgo: number }) {
  if (isNaN(minutesAgo) || minutesAgo < 0)
    return <Circle className="size-2.5 fill-muted-foreground text-muted-foreground" />
  if (minutesAgo <= 2) return <Circle className="size-2.5 fill-emerald-500 text-emerald-500" />
  if (minutesAgo <= 5) return <Circle className="size-2.5 fill-amber-500 text-amber-500" />
  return <Circle className="size-2.5 fill-muted-foreground text-muted-foreground" />
}

export function ActiveUsersMonitor() {
  const [activeUsers, setActiveUsers] = useState<ActiveUser[]>([])
  const [statistics, setStatistics] = useState<Statistics | null>(null)
  const [connected, setConnected] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [lastUpdated, setLastUpdated] = useState<string | null>(null)
  const [timeframe, setTimeframe] = useState(5)
  const [connectedAdmins, setConnectedAdmins] = useState(0)
  const [reconnecting, setReconnecting] = useState(false)
  const [connectionAttempts, setConnectionAttempts] = useState(0)

  const socketRef = useRef<Socket | null>(null)
  const fetchingRef = useRef(false)
  const lastRefreshTime = useRef(0)
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const mountedRef = useRef(true)
  const connectedRef = useRef(false)
  const attemptsRef = useRef(0)

  const { isActive: heartbeatActive } = useHeartbeat({
    enabled: true,
    currentPage: '/admin/usuarios/activos',
  })

  const fetchActiveUsersManual = useCallback(async () => {
    const now = Date.now()
    if (now - lastRefreshTime.current < FETCH_THROTTLE_TIME) return
    lastRefreshTime.current = now
    if (fetchingRef.current || !mountedRef.current) return
    fetchingRef.current = true

    try {
      const token = getToken()
      if (!token) throw new Error('No hay token de autenticación')

      const response = await fetch(`${ENDPOINTS.ADMIN}/users/active?timeframe=${timeframe}`, {
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      })
      if (!response.ok) throw new Error(`Error ${response.status}: ${response.statusText}`)

      const data = await response.json()
      if (mountedRef.current && data.success) {
        setActiveUsers(data.data.active_users || [])
        setLastUpdated(data.data.last_updated)
        setError(null)
      }
    } catch (err: any) {
      if (mountedRef.current) setError(err.message)
    } finally {
      fetchingRef.current = false
    }
  }, [timeframe])

  const fetchStatistics = useCallback(async () => {
    if (fetchingRef.current || !mountedRef.current) return
    fetchingRef.current = true

    try {
      const token = getToken()
      if (!token) throw new Error('No hay token de autenticación')

      const response = await fetch(`${ENDPOINTS.ADMIN}/users/activity-stats`, {
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      })
      if (response.ok) {
        const data = await response.json()
        if (mountedRef.current) {
          setStatistics(data.data)
          setLastUpdated(new Date().toISOString())
        }
      }
    } catch (err) {
      console.error('Error fetching statistics:', err)
    } finally {
      setTimeout(() => {
        fetchingRef.current = false
      }, 2000)
    }
  }, [])

  const initializeWebSocket = useCallback(() => {
    const token = getToken()
    if (!token) {
      setError('Token de autenticación no encontrado')
      setLoading(false)
      return
    }

    const socket = io(`${WS_ORIGIN}/admin`, {
      path: WS_PATH,
      auth: { token },
      transports: ['websocket', 'polling'],
      forceNew: true,
      timeout: 10000,
      reconnection: false,
    })
    socketRef.current = socket

    socket.on('connect', () => {
      if (!mountedRef.current) return
      setConnected(true)
      connectedRef.current = true
      setError(null)
      setLoading(false)
      setReconnecting(false)
      setConnectionAttempts(0)
      attemptsRef.current = 0
    })

    socket.on('disconnect', (reason) => {
      if (!mountedRef.current) return
      setConnected(false)
      connectedRef.current = false
      if (reason !== 'io client disconnect' && attemptsRef.current < MAX_RECONNECT_ATTEMPTS) {
        scheduleReconnect()
      }
    })

    socket.on('connect_error', (err) => {
      if (!mountedRef.current) return
      setConnected(false)
      connectedRef.current = false
      setLoading(false)
      setError(`Conexión WebSocket interrumpida: ${err.message}`)
      setTimeout(() => {
        if (!connectedRef.current && mountedRef.current) {
          fetchActiveUsersManual()
          setTimeout(() => fetchStatistics(), 2000)
        }
      }, 1000)
      if (attemptsRef.current < MAX_RECONNECT_ATTEMPTS) scheduleReconnect()
    })

    socket.on('active_users_update', (data) => {
      if (!mountedRef.current) return
      setActiveUsers(data.active_users || [])
      setStatistics(data.statistics)
      setLastUpdated(data.last_updated)
      setConnectedAdmins(data.connected_admins || 0)
      setError(null)
    })

    socket.on('error', (err: any) => {
      if (mountedRef.current) setError(err.message || 'Error del servidor')
    })
  }, [fetchActiveUsersManual, fetchStatistics])

  const scheduleReconnect = useCallback(() => {
    if (attemptsRef.current >= MAX_RECONNECT_ATTEMPTS || !mountedRef.current) {
      setReconnecting(false)
      return
    }
    setReconnecting(true)
    attemptsRef.current += 1
    setConnectionAttempts(attemptsRef.current)

    if (socketRef.current) {
      socketRef.current.disconnect()
      socketRef.current = null
    }

    reconnectTimeoutRef.current = setTimeout(
      () => {
        if (mountedRef.current) initializeWebSocket()
      },
      RECONNECT_INTERVAL * attemptsRef.current,
    )
  }, [initializeWebSocket])

  useEffect(() => {
    mountedRef.current = true
    initializeWebSocket()
    return () => {
      mountedRef.current = false
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current)
      socketRef.current?.disconnect()
      socketRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (connected && socketRef.current) {
      socketRef.current.emit('change_timeframe', timeframe)
    } else if (!connected) {
      const timeoutId = setTimeout(() => fetchActiveUsersManual(), 1000)
      return () => clearTimeout(timeoutId)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeframe, connected])

  useEffect(() => {
    if (connected) return
    const interval = setInterval(() => {
      if (!fetchingRef.current && mountedRef.current) {
        fetchActiveUsersManual()
        setTimeout(() => fetchStatistics(), 5000)
      }
    }, 60000)
    return () => clearInterval(interval)
  }, [connected, fetchActiveUsersManual, fetchStatistics])

  const handleManualRefresh = useCallback(async () => {
    const now = Date.now()
    if (now - lastRefreshTime.current < MANUAL_REFRESH_COOLDOWN) {
      const remaining = Math.ceil((MANUAL_REFRESH_COOLDOWN - (now - lastRefreshTime.current)) / 1000)
      setError(`Por favor esperá ${remaining} segundos antes del próximo refresh`)
      setTimeout(() => setError(null), 3000)
      return
    }
    lastRefreshTime.current = now
    setLoading(true)
    setError(null)

    if (connected && socketRef.current) {
      socketRef.current.emit('request_update')
      setLoading(false)
      return
    }

    await fetchActiveUsersManual()
    setTimeout(async () => {
      if (!fetchingRef.current && mountedRef.current) await fetchStatistics()
      setLoading(false)
    }, 3000)
  }, [connected, fetchActiveUsersManual, fetchStatistics])

  if (loading && activeUsers.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
          <RefreshCw className="size-8 animate-spin text-primary" />
          <h3 className="text-base font-semibold">Conectando al monitor de usuarios</h3>
          <p className="max-w-sm text-sm text-muted-foreground">
            Estableciendo conexión en tiempo real con el sistema de monitoreo...
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-semibold">Monitor de usuarios activos</h3>
            {connected ? (
              <Wifi className="size-4 text-emerald-600" />
            ) : (
              <TriangleAlert className="size-4 text-amber-500" />
            )}
            {heartbeatActive && <Heart className="size-4 text-rose-500" />}
          </div>
          <div className="flex items-center gap-2">
            <NativeSelect
              value={timeframe}
              onChange={(e) => setTimeframe(Number(e.target.value))}
              className="w-40"
            >
              <option value={1}>Último minuto</option>
              <option value={5}>Últimos 5 min</option>
              <option value={15}>Últimos 15 min</option>
              <option value={30}>Últimos 30 min</option>
              <option value={60}>Última hora</option>
            </NativeSelect>
            <Button size="icon-sm" variant="outline" onClick={handleManualRefresh} disabled={loading}>
              <RefreshCw className={loading ? 'animate-spin' : ''} />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {statistics?.summary && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border-2 border-emerald-500/30 p-3 text-center">
                <div className="text-xl font-bold text-emerald-600">{activeUsers.length}</div>
                <div className="text-xs text-muted-foreground">Activos ahora</div>
              </div>
              <div className="rounded-lg border-2 border-sky-500/30 p-3 text-center">
                <div className="text-xl font-bold text-sky-600">{statistics.summary.active_today ?? 0}</div>
                <div className="text-xs text-muted-foreground">Activos hoy</div>
              </div>
              <div className="rounded-lg border-2 border-amber-500/30 p-3 text-center">
                <div className="text-xl font-bold text-amber-600">{statistics.summary.enabled_users ?? 0}</div>
                <div className="text-xs text-muted-foreground">Usuarios habilitados</div>
              </div>
              <div className="rounded-lg border-2 border-muted p-3 text-center">
                <div className="text-xl font-bold">{connectedAdmins}</div>
                <div className="text-xs text-muted-foreground">Admins conectados</div>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm">
              <span>Estado:</span>
              {connected ? (
                <Badge variant="success">
                  <Signal className="size-3" /> Tiempo real
                </Badge>
              ) : reconnecting ? (
                <Badge variant="warning">
                  <RefreshCw className="size-3 animate-spin" /> Reconectando ({connectionAttempts}/{MAX_RECONNECT_ATTEMPTS})
                </Badge>
              ) : (
                <Badge variant="warning">
                  <Clock className="size-3" /> Modo manual
                </Badge>
              )}
            </div>
            {lastUpdated && (
              <span className="text-xs text-muted-foreground">
                Última actualización: {new Date(lastUpdated).toLocaleTimeString()}
              </span>
            )}
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm">
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" />
              <span>{error}</span>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="gap-0 py-0">
        <CardHeader className="border-b py-3">
          <h4 className="flex items-center gap-2 text-sm font-semibold">
            <UserCheck className="size-4" /> Usuarios activos (últimos {timeframe} minutos)
          </h4>
        </CardHeader>
        <CardContent className="px-0 py-0">
          {activeUsers.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10 text-center text-muted-foreground">
              <Users className="size-10" />
              <p className="text-sm">No hay usuarios activos en los últimos {timeframe} minutos</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Estado</TableHead>
                  <TableHead>Usuario</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Rol</TableHead>
                  <TableHead>Última actividad</TableHead>
                  <TableHead>Tiempo</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {activeUsers.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell>
                      <StatusIndicator minutesAgo={user.minutes_since_activity} />
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">
                        {user.first_name} {user.last_name}
                      </div>
                      <div className="text-xs text-muted-foreground">ID: {user.id}</div>
                    </TableCell>
                    <TableCell>{user.email}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{user.role_name}</Badge>
                    </TableCell>
                    <TableCell>
                      <div>{user.last_activity_time ?? user.last_login_time ?? 'Sin datos'}</div>
                      <div className="text-xs text-muted-foreground">
                        {user.last_activity_date ?? user.last_login_date ?? 'Sin fecha'}
                      </div>
                    </TableCell>
                    <TableCell>{formatTimeSinceActivity(user.minutes_since_activity)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
