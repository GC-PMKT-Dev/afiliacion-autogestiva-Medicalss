'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, ShieldAlert } from 'lucide-react'
import { useAuth } from '@/lib/auth-context'
import { tieneAccesoAlPanel, type Role } from '@/lib/config'

const ROLE_NAMES: Record<number, string> = {
  1: 'Vendedor',
  2: 'Supervisor',
  3: 'Administrador',
  4: 'Back Office',
  5: 'Administrativo',
}

function FullscreenSpinner() {
  return (
    <div className="flex h-screen items-center justify-center">
      <Loader2 className="size-6 animate-spin text-muted-foreground" />
    </div>
  )
}

export function RequireRole({
  allowedRoles,
  children,
}: {
  allowedRoles: Role[]
  children: React.ReactNode
}) {
  const { user, loading, isAuthenticated, logout } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (loading) return

    if (!isAuthenticated) {
      router.replace('/login')
      return
    }

    // Sesión guardada de un rol sin panel: se cierra y vuelve al login.
    if (user && !tieneAccesoAlPanel(user.role)) {
      logout(false)
    }
    // logout no está memoizado en el contexto: no va en deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, isAuthenticated, user, router])

  if (loading || !isAuthenticated) {
    return <FullscreenSpinner />
  }

  if (user && !tieneAccesoAlPanel(user.role)) {
    return <FullscreenSpinner />
  }

  if (user && !allowedRoles.includes(user.role as Role)) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-3 text-center">
        <ShieldAlert className="size-10 text-destructive" />
        <h1 className="text-lg font-semibold">Acceso denegado</h1>
        <p className="max-w-sm text-sm text-muted-foreground">
          Esta sección requiere permisos de:{' '}
          {allowedRoles.map((role) => ROLE_NAMES[role]).join(', ')}.
        </p>
      </div>
    )
  }

  return <>{children}</>
}
