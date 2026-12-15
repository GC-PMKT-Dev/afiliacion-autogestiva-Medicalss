'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  ArrowDown,
  ArrowUp,
  Clock,
  Loader2,
  Lock,
  MessageCircle,
  MessagesSquare,
  Search,
  Send,
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import api from '@/lib/api'
import { API_URL } from '@/lib/config'
import type { ConversacionRecontactoBO, EstadoConversacionRecontacto, MensajeRecontactoBO } from './types'
import { AdjuntoMensaje } from '@/components/whatsapp/adjunto-mensaje'

function estadoBadge(estado: EstadoConversacionRecontacto) {
  if (estado === 'abierta') return <Badge variant="success">Abierta</Badge>
  if (estado === 'cerrada') return <Badge variant="secondary">Cerrada</Badge>
  return (
    <Badge variant="warning">
      <Clock className="size-3" /> Esperando respuesta
    </Badge>
  )
}

function formatearHora(fecha: string) {
  return new Date(fecha).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

export default function WhatsAppBackOfficePage() {
  const [conversaciones, setConversaciones] = useState<ConversacionRecontactoBO[]>([])
  const [loadingLista, setLoadingLista] = useState(true)
  const [search, setSearch] = useState('')

  const [seleccionada, setSeleccionada] = useState<ConversacionRecontactoBO | null>(null)
  const [mensajes, setMensajes] = useState<MensajeRecontactoBO[]>([])
  const [puedeResponder, setPuedeResponder] = useState(false)
  const [loadingMensajes, setLoadingMensajes] = useState(false)

  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)

  const scrollRef = useRef<HTMLDivElement>(null)

  const cargarConversaciones = async () => {
    setLoadingLista(true)
    try {
      const { data } = await api.get(`${API_URL}/backoffice/whatsapp/conversaciones`, {
        params: search ? { search } : undefined,
      })
      setConversaciones(data.data ?? [])
    } catch (error) {
      toast.error('Error al cargar las conversaciones de WhatsApp')
    } finally {
      setLoadingLista(false)
    }
  }

  useEffect(() => {
    cargarConversaciones()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const timeout = setTimeout(cargarConversaciones, 300)
    return () => clearTimeout(timeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search])

  const abrirConversacion = async (conv: ConversacionRecontactoBO) => {
    setSeleccionada(conv)
    setLoadingMensajes(true)
    setMensajes([])
    try {
      const { data } = await api.get(`${API_URL}/backoffice/whatsapp/conversaciones/${conv.id}/mensajes`)
      setMensajes(data.data?.mensajes ?? [])
      setPuedeResponder(!!data.data?.puede_responder)
    } catch (error) {
      toast.error('Error al cargar los mensajes de la conversación')
    } finally {
      setLoadingMensajes(false)
    }
  }

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight })
  }, [mensajes])

  const enviarMensaje = async () => {
    if (!seleccionada || !texto.trim()) return
    setEnviando(true)
    try {
      const { data } = await api.post(`${API_URL}/backoffice/whatsapp/conversaciones/${seleccionada.id}/mensajes`, {
        mensaje: texto.trim(),
      })
      if (data.success) {
        setMensajes((prev) => [...prev, data.data])
        setTexto('')
        cargarConversaciones()
      } else {
        toast.error(data.message || 'No se pudo enviar el mensaje')
      }
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Error al enviar el mensaje')
    } finally {
      setEnviando(false)
    }
  }

  const nombreConversacion = (c: ConversacionRecontactoBO) =>
    c.prospecto_nombre ? `${c.prospecto_nombre} ${c.prospecto_apellido ?? ''}`.trim() : c.telefono

  return (
    <div className="grid h-[calc(100vh-9rem)] grid-cols-1 gap-4 lg:grid-cols-[340px_1fr]">
      {/* Lista de conversaciones */}
      <Card className="flex min-h-0 flex-col gap-0 py-0">
        <div className="border-b p-3">
          <div className="relative">
            <Search className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Buscar por nombre o teléfono..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8"
            />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto">
          {loadingLista ? (
            <div className="flex flex-col items-center gap-2 py-10 text-muted-foreground">
              <Loader2 className="size-5 animate-spin" />
              <span className="text-sm">Cargando conversaciones...</span>
            </div>
          ) : conversaciones.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-10 text-center text-muted-foreground">
              <MessagesSquare className="size-10" />
              <p className="text-sm">Todavía no se envió ningún recontacto por WhatsApp.</p>
            </div>
          ) : (
            conversaciones.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => abrirConversacion(c)}
                className={`flex w-full flex-col gap-1 border-b px-4 py-3 text-left transition-colors hover:bg-muted/50 ${
                  seleccionada?.id === c.id ? 'bg-muted' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-medium">{nombreConversacion(c)}</span>
                  <span className="shrink-0 text-[11px] text-muted-foreground">{formatearHora(c.ultima_actividad)}</span>
                </div>
                <p className="truncate text-xs text-muted-foreground">
                  {c.ultimo_mensaje_direccion === 'entrante' ? '' : '↳ '}
                  {c.ultimo_mensaje}
                </p>
                {estadoBadge(c.estado)}
              </button>
            ))
          )}
        </div>
      </Card>

      {/* Hilo de la conversación */}
      <Card className="flex min-h-0 flex-col gap-0 py-0">
        {!seleccionada ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 text-muted-foreground">
            <MessageCircle className="size-12" />
            <p className="text-sm">Elegí una conversación para ver los mensajes</p>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
              <div>
                <p className="text-sm font-semibold">{nombreConversacion(seleccionada)}</p>
                <p className="text-xs text-muted-foreground">{seleccionada.telefono}</p>
              </div>
              {estadoBadge(seleccionada.estado)}
            </div>

            <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto bg-muted/30 p-4">
              {loadingMensajes ? (
                <div className="flex flex-col items-center gap-2 py-10 text-muted-foreground">
                  <Loader2 className="size-5 animate-spin" />
                  <span className="text-sm">Cargando mensajes...</span>
                </div>
              ) : (
                mensajes.map((m) => {
                  const esSaliente = m.direccion === 'saliente'
                  return (
                    <div key={m.id} className={`flex ${esSaliente ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[75%] rounded-xl p-3 shadow-sm ${esSaliente ? 'bg-background' : 'bg-muted'}`}>
                        <div className="mb-1 flex items-center gap-1 text-xs text-muted-foreground">
                          {esSaliente ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />}
                          {m.origen === 'recontacto' ? 'Recontacto' : m.origen === 'backoffice' ? 'BackOffice' : 'Prospecto'}
                          {m.usuario_nombre && (
                            <span className="ml-1">
                              · {m.usuario_nombre} {m.usuario_apellido}
                            </span>
                          )}
                        </div>
                        <p className="text-sm whitespace-pre-wrap">{m.mensaje}</p>
                        <AdjuntoMensaje url={m.archivo_url} tipo={m.archivo_tipo} />
                        <div className="mt-2 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                          <span>{formatearHora(m.created_at)}</span>
                          {m.estado_entrega === 'fallido' && <Badge variant="destructive">Fallido</Badge>}
                        </div>
                      </div>
                    </div>
                  )
                })
              )}
            </div>

            <div className="border-t p-3">
              {puedeResponder ? (
                <div className="flex items-end gap-2">
                  <Textarea
                    value={texto}
                    onChange={(e) => setTexto(e.target.value)}
                    placeholder="Escribí una respuesta..."
                    rows={2}
                    className="flex-1"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault()
                        enviarMensaje()
                      }
                    }}
                  />
                  <Button onClick={enviarMensaje} disabled={enviando || !texto.trim()}>
                    {enviando ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                    Enviar
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded-lg bg-muted px-3 py-2.5 text-xs text-muted-foreground">
                  <Lock className="size-3.5 shrink-0" />
                  {seleccionada.estado === 'cerrada'
                    ? 'Esta conversación está cerrada.'
                    : 'Todavía no se puede escribir: esperando a que el prospecto responda el mensaje de recontacto.'}
                </div>
              )}
            </div>
          </>
        )}
      </Card>
    </div>
  )
}
