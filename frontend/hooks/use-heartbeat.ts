'use client'

import { useCallback, useRef } from 'react'
import api from '@/lib/api'
import { ENDPOINTS } from '@/lib/config'
import { getToken } from '@/lib/auth-storage'

interface UseHeartbeatOptions {
  interval?: number
  enabled?: boolean
  currentPage?: string
}

export default function useHeartbeat({ enabled = true, currentPage }: UseHeartbeatOptions = {}) {
  const lastHeartbeatRef = useRef<number | null>(null)

  const manualHeartbeat = useCallback(
    async (page?: string, action = 'heartbeat') => {
      if (!enabled || !getToken()) return false

      const now = Date.now()
      if (lastHeartbeatRef.current && now - lastHeartbeatRef.current < 25000) return false

      try {
        const { data } = await api.post(`${ENDPOINTS.ADMIN}/users/heartbeat`, {
          page: page ?? currentPage ?? window.location.pathname,
          action,
          timestamp: new Date().toISOString(),
        })
        if (data.success) {
          lastHeartbeatRef.current = now
          return true
        }
        return false
      } catch (error) {
        console.error('Error enviando heartbeat:', error)
        return false
      }
    },
    [enabled, currentPage],
  )

  return { manualHeartbeat, isActive: enabled }
}
