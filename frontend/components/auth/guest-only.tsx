'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { useAuth } from '@/lib/auth-context'
import { ROLE_HOME, tieneAccesoAlPanel } from '@/lib/config'

// Envuelve páginas públicas (login, register, reset). Si ya hay una sesión
// activa, redirige directo al dashboard que le corresponde a ese rol. Una
// sesión guardada de un rol sin panel (p.ej. de antes de cerrar frontv1) se
// descarta para que pueda ingresar con otro usuario.
export function GuestOnly({ children }: { children: React.ReactNode }) {
  const { user, loading, isAuthenticated, logout } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (loading || !isAuthenticated || !user) return

    if (!tieneAccesoAlPanel(user.role)) {
      logout(false)
      return
    }

    router.replace(ROLE_HOME[user.role])
    // logout no está memoizado en el contexto: no va en deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, isAuthenticated, user, router])

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return <>{children}</>
}
