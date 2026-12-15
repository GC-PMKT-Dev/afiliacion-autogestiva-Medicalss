'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import apiCliente from '@/lib/api-cliente'
import { ENDPOINTS } from '@/lib/config'
import { clearClienteSesion, getClienteToken } from '@/lib/cliente-auth-storage'
import { AutogestionShell } from '@/components/autogestion/chrome'

// Mientras se valida la sesión se muestra el mismo marco del funnel (header y
// pasos) con un spinner en el contenido: el paso a paso no "parpadea" en blanco.
function CargandoSesion({ step }: { step?: number }) {
  return (
    <AutogestionShell step={step} animarEntrada={false}>
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="size-6 animate-spin text-brand/40" aria-label="Cargando" />
      </div>
    </AutogestionShell>
  )
}

// Mismo patrón que components/auth/require-role.tsx, pero contra la sesión de
// cliente (aislada de la de staff, ver api-cliente.ts). Revalida el token
// contra el backend en cada montaje en vez de confiar ciegamente en que existe
// en sessionStorage, porque puede haber expirado (24h) sin que el cliente lo note.
export function RequireCliente({ children, step }: { children: React.ReactNode; step?: number }) {
  const router = useRouter()
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!getClienteToken()) {
      router.replace('/autogestion/iniciar')
      return
    }

    apiCliente
      .get(`${ENDPOINTS.CLIENTES}/me`)
      .then(() => setReady(true))
      .catch(() => {
        clearClienteSesion()
        router.replace('/autogestion/iniciar')
      })
  }, [router])

  if (!ready) return <CargandoSesion step={step} />

  return <>{children}</>
}
