'use client'

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import api from './api'
import { ENDPOINTS } from './config'
import {
  type AuthUser,
  clearAuthData,
  getStoredUser,
  setAuthData,
} from './auth-storage'
import sessionExpiredManager from './session-expired-manager'

interface AuthContextValue {
  user: AuthUser | null
  loading: boolean
  isAuthenticated: boolean
  login: (userData: AuthUser, token: string) => boolean
  logout: (showMessage?: boolean) => Promise<void>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth debe ser usado dentro de AuthProvider')
  }
  return context
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)
  const router = useRouter()

  useEffect(() => {
    setUser(getStoredUser())
    setLoading(false)
  }, [])

  const login = (userData: AuthUser, token: string) => {
    try {
      setAuthData(userData, token)
      setUser(userData)
      return true
    } catch (error) {
      console.error('Error en login:', error)
      return false
    }
  }

  const logout = async (showMessage = true) => {
    const stored = getStoredUser()
    try {
      if (stored?.sessionId && stored.loginTime) {
        const logoutTime = new Date().toISOString()
        const sessionTimeSeconds = Math.floor(
          (Date.now() - new Date(stored.loginTime).getTime()) / 1000,
        )
        await api.post(`${ENDPOINTS.SESSIONS}/end`, {
          session_id: parseInt(stored.sessionId, 10),
          logout_time: logoutTime,
          session_time: sessionTimeSeconds,
        })
      }
    } catch (error) {
      console.warn('Error cerrando sesión en backend:', error)
    }

    clearAuthData()
    setUser(null)
    sessionExpiredManager.reset()

    if (showMessage) {
      toast.success('Sesión cerrada', {
        description: 'Has cerrado sesión exitosamente.',
      })
    }

    router.replace('/login')
  }

  return (
    <AuthContext.Provider
      value={{ user, loading, isAuthenticated: !!user, login, logout }}
    >
      {children}
    </AuthContext.Provider>
  )
}
