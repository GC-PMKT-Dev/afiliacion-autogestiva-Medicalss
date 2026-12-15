'use client'

import { Suspense, useEffect, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { Loader2, AlertCircle } from 'lucide-react'
import { AutogestionShell, SectionCard, PrimaryButton } from '@/components/autogestion/chrome'
import apiCliente from '@/lib/api-cliente'
import { ENDPOINTS } from '@/lib/config'
import { setClienteSesion } from '@/lib/cliente-auth-storage'

// Acceso directo desde el Cober Flow (WhatsApp): canjea el token del link por la
// sesión de cliente (sin OTP) y lleva directo a la póliza precargada, o al
// estado si ya hay una solicitud en curso.
function AccesoContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [error, setError] = useState<string | null>(null)
  const yaCorrio = useRef(false)

  useEffect(() => {
    if (yaCorrio.current) return
    yaCorrio.current = true

    const token = searchParams.get('t')
    if (!token) {
      setError('El enlace está incompleto. Volvé a escribir "QUIERO MEDICALS" por WhatsApp para pedir uno nuevo.')
      return
    }

    ;(async () => {
      try {
        const { data } = await apiCliente.post(`${ENDPOINTS.CLIENTES}/acceso`, { token })

        setClienteSesion(
          {
            id: String(data.cliente.id),
            nombre: data.cliente.nombre,
            apellido: data.cliente.apellido,
            tieneProspecto: data.cliente.tieneProspecto,
          },
          data.token,
        )

        // ¿Ya hay una solicitud en curso? Ir al estado; si no, a la póliza.
        let destinoEstado: string | null = null
        try {
          const { data: cont } = await apiCliente.get(`${ENDPOINTS.CLIENTES}/continuar`)
          if (cont?.paso === 'estado' && cont?.estado_url) destinoEstado = cont.estado_url
        } catch {
          /* si /continuar falla, seguimos a la póliza igual */
        }

        if (destinoEstado) {
          window.location.href = destinoEstado
          return
        }
        if (data.cotizacionId) {
          router.replace(`/autogestion/poliza?cotizacion_id=${data.cotizacionId}`)
        } else {
          router.replace('/autogestion/cotizador')
        }
      } catch (err: any) {
        setError(
          err?.response?.data?.message ??
            'No pudimos abrir tu afiliación. Volvé a escribir "QUIERO MEDICALS" por WhatsApp para pedir un enlace nuevo.',
        )
      }
    })()
  }, [router, searchParams])

  if (error) {
    return (
      <AutogestionShell>
        <div className="mx-auto max-w-md">
          <SectionCard>
            <div className="space-y-3 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[12px] bg-red-50 text-red-600">
                <AlertCircle className="h-6 w-6" />
              </div>
              <h2 className="text-xl font-extrabold tracking-[-0.02em] text-heading">No pudimos abrir tu afiliación</h2>
              <p className="text-sm text-body">{error}</p>
            </div>
            <Link href="/autogestion/iniciar" className="mt-4 block">
              <PrimaryButton type="button">Ingresar con mis datos</PrimaryButton>
            </Link>
          </SectionCard>
        </div>
      </AutogestionShell>
    )
  }

  return (
    <AutogestionShell>
      <div className="flex h-[50vh] flex-col items-center justify-center gap-3">
        <Loader2 className="size-6 animate-spin text-brand/40" />
        <p className="text-sm text-brand-muted">Abriendo tu afiliación…</p>
      </div>
    </AutogestionShell>
  )
}

export default function AccesoPage() {
  return (
    <Suspense fallback={null}>
      <AccesoContent />
    </Suspense>
  )
}
