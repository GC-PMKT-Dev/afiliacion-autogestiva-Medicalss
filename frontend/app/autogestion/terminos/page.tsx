'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, ArrowLeft, FileText, Loader2, Lock } from 'lucide-react'
import { AutogestionShell, PrimaryButton } from '@/components/autogestion/chrome'
import { RequireCliente } from '@/components/autogestion/RequireCliente'
import apiCliente from '@/lib/api-cliente'
import { ENDPOINTS } from '@/lib/config'
import { heredarSesionDeOpener } from '@/lib/cliente-auth-storage'

// Términos y Condiciones de la afiliación. Sólo se ven con sesión de cliente y
// estando en el último paso de la solicitud: el backend (GET /clientes/terminos)
// lo valida contra el borrador y recién ahí entrega el texto. Se abre en una
// pestaña nueva desde el paso Resumen de /autogestion/poliza.

interface Bloque {
  tipo: 'p' | 'h' | 'ul'
  texto?: string
  destacado?: string
  titulo?: string
  items?: string[]
}

interface Seccion {
  id: string
  titulo: string
  bloques: Bloque[]
}

interface Terminos {
  version: string
  titulo: string
  secciones: Seccion[]
  cotizacion_id: number | null
}

type Estado = 'cargando' | 'ok' | 'bloqueado' | 'error'

const idSubtitulo = (seccionId: string, i: number) => `${seccionId}-${i}`

function BloqueTexto({ bloque, id }: { bloque: Bloque; id: string }) {
  if (bloque.tipo === 'h') {
    return (
      <h3 id={id} className="scroll-mt-24 pt-3 text-sm font-semibold tracking-tight text-heading">
        {bloque.texto}
      </h3>
    )
  }
  if (bloque.tipo === 'ul') {
    return (
      <div>
        {bloque.titulo && <p className="font-semibold text-ink">{bloque.titulo}</p>}
        <ul className="mt-2 list-disc space-y-1.5 pl-5 marker:text-brand">
          {(bloque.items ?? []).map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      </div>
    )
  }
  return (
    <p>
      {bloque.destacado && <strong className="font-semibold text-ink">{bloque.destacado} </strong>}
      {bloque.texto}
    </p>
  )
}

function TerminosContent() {
  const router = useRouter()
  const [estado, setEstado] = useState<Estado>('cargando')
  const [terminos, setTerminos] = useState<Terminos | null>(null)
  const [enPestanaNueva, setEnPestanaNueva] = useState(false)

  const cargar = () => {
    setEstado('cargando')
    apiCliente
      .get<Terminos>(`${ENDPOINTS.CLIENTES}/terminos`)
      .then(({ data }) => {
        setTerminos(data)
        setEstado('ok')
      })
      .catch((err) => setEstado(err?.response?.data?.code === 'TERMINOS_NO_DISPONIBLES' ? 'bloqueado' : 'error'))
  }

  useEffect(() => {
    setEnPestanaNueva(!!window.opener)
    cargar()
  }, [])

  const volver = () => {
    // Abierta desde la solicitud: se cierra y queda la pestaña original, intacta.
    if (window.opener) {
      window.close()
      if (window.closed) return
    }
    const cotizacionId = terminos?.cotizacion_id
    router.push(cotizacionId ? `/autogestion/poliza?cotizacion_id=${cotizacionId}&desde=terminos` : '/autogestion/continuar')
  }

  const irA = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  if (estado === 'cargando') {
    return (
      <AutogestionShell>
        <div className="flex h-[60vh] items-center justify-center">
          <Loader2 className="size-6 animate-spin text-brand/40" />
        </div>
      </AutogestionShell>
    )
  }

  if (estado === 'bloqueado' || estado === 'error') {
    const bloqueado = estado === 'bloqueado'
    return (
      <AutogestionShell>
        <div className="mx-auto max-w-md rounded-brand-lg border border-line bg-white p-10 text-center shadow-sm">
          {bloqueado ? (
            <Lock className="mx-auto mb-4 h-11 w-11 text-brand" />
          ) : (
            <AlertCircle className="mx-auto mb-4 h-11 w-11 text-brand" />
          )}
          <h1 className="text-xl font-bold tracking-tight text-heading">
            {bloqueado ? 'Esta página no está disponible' : 'No pudimos cargar los términos'}
          </h1>
          <p className="mt-2 text-sm text-body">
            {bloqueado
              ? 'Los términos y condiciones se consultan desde el último paso de tu solicitud de afiliación.'
              : 'Revisá tu conexión e intentá de nuevo en un momento.'}
          </p>
          <PrimaryButton
            type="button"
            className="mt-6"
            onClick={() => (bloqueado ? router.push('/autogestion/continuar') : cargar())}
          >
            {bloqueado ? 'Ir a mi solicitud' : 'Reintentar'}
          </PrimaryButton>
        </div>
      </AutogestionShell>
    )
  }

  if (!terminos) return null
  const textoVolver = enPestanaNueva ? 'Cerrar y volver a mi solicitud' : 'Volver a mi solicitud'

  return (
    <AutogestionShell>
      <button
        type="button"
        onClick={volver}
        className="mb-6 flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-brand-muted transition-colors hover:text-heading"
      >
        <ArrowLeft className="h-4 w-4" />
        {textoVolver}
      </button>

      <header className="mb-8 flex items-start gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-brand text-white">
          <FileText className="h-6 w-6" />
        </div>
        <div className="min-w-0">
          <h1 className="text-2xl font-extrabold tracking-[-0.02em] text-heading">{terminos.titulo}</h1>
          <p className="mt-1 max-w-2xl text-sm text-body">
            Son las condiciones que aceptás al enviar tu solicitud de afiliación a Medical&apos;s. Leelas con atención
            antes de confirmar.
          </p>
          <p className="mt-1 text-xs text-brand-muted">Versión {terminos.version}</p>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:items-start">
        {/* Índice */}
        <nav
          aria-label="Índice"
          className="rounded-brand-lg border border-line bg-white p-5 shadow-sm lg:sticky lg:top-[92px]"
        >
          <p className="mb-3 text-[10px] font-bold uppercase tracking-widest text-brand-muted">Índice</p>
          <ol className="space-y-3 text-sm">
            {terminos.secciones.map((s, si) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => irA(s.id)}
                  className="text-left font-semibold text-heading transition-colors hover:text-brand-text"
                >
                  {si + 1}. {s.titulo}
                </button>
                {s.bloques.some((b) => b.tipo === 'h') && (
                  <ul className="mt-1.5 hidden space-y-1 border-l border-line pl-3 lg:block">
                    {s.bloques.map((b, bi) =>
                      b.tipo === 'h' ? (
                        <li key={bi}>
                          <button
                            type="button"
                            onClick={() => irA(idSubtitulo(s.id, bi))}
                            className="text-left text-xs text-brand-muted transition-colors hover:text-brand-text"
                          >
                            {b.texto}
                          </button>
                        </li>
                      ) : null,
                    )}
                  </ul>
                )}
              </li>
            ))}
          </ol>
        </nav>

        {/* Texto */}
        <div className="space-y-5">
          {terminos.secciones.map((s, si) => (
            <article
              key={s.id}
              id={s.id}
              className="scroll-mt-24 rounded-brand-lg border border-line bg-white p-6 shadow-sm sm:p-8"
            >
              <h2 className="mb-4 flex items-baseline gap-2 text-lg font-bold tracking-tight text-heading">
                <span className="text-brand-text">{si + 1}.</span>
                {s.titulo}
              </h2>
              <div className="space-y-3 text-sm leading-relaxed text-body">
                {s.bloques.map((b, bi) => (
                  <BloqueTexto key={bi} bloque={b} id={idSubtitulo(s.id, bi)} />
                ))}
              </div>
            </article>
          ))}

          <div className="flex flex-col gap-4 rounded-brand-lg border border-brand-border bg-brand-soft p-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-heading">¿Ya los leíste?</p>
              <p className="mt-0.5 text-sm text-body">
                Volvé a tu solicitud y marcá la casilla para aceptarlos y enviarla.
              </p>
            </div>
            <PrimaryButton type="button" className="sm:w-auto sm:px-6" onClick={volver}>
              <ArrowLeft className="h-4 w-4" />
              {textoVolver}
            </PrimaryButton>
          </div>
        </div>
      </div>
    </AutogestionShell>
  )
}

export default function TerminosPage() {
  // Antes de validar la sesión: la pestaña abierta desde la solicitud toma la
  // sesión de la pestaña original si el navegador no copió el sessionStorage.
  const [listo, setListo] = useState(false)
  useEffect(() => {
    heredarSesionDeOpener()
    setListo(true)
  }, [])
  if (!listo) return null

  return (
    <RequireCliente>
      <TerminosContent />
    </RequireCliente>
  )
}
