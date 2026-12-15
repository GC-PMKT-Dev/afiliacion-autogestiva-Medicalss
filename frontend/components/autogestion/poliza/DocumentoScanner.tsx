'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Camera, RotateCw, Wand2, X, Check, RefreshCw } from 'lucide-react'

const MAX_LADO = 1600 // px — cap del lado mayor para no generar archivos enormes

// Escáner de documentos self-service: abre la cámara trasera, captura un cuadro,
// permite rotarlo y mejorar el contraste (blanco y negro), y devuelve un File JPEG.
// No hace detección automática de bordes / de-warp de perspectiva (eso necesita
// OpenCV) — el encuadre lo hace el usuario con la cámara.
export function DocumentoScanner({
  open,
  onClose,
  onCapture,
}: {
  open: boolean
  onClose: () => void
  onCapture: (file: File) => void
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [errorCamara, setErrorCamara] = useState<string | null>(null)
  const [capturada, setCapturada] = useState<string | null>(null)
  const [rotacion, setRotacion] = useState(0)
  const [mejorar, setMejorar] = useState(true)
  const [procesando, setProcesando] = useState(false)

  const detenerStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
  }, [])

  const iniciarCamara = useCallback(async () => {
    setErrorCamara(null)
    setCapturada(null)
    setRotacion(0)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play().catch(() => {})
      }
    } catch {
      setErrorCamara('No pudimos acceder a la cámara. Revisá los permisos o subí una foto desde tus archivos.')
    }
  }, [])

  useEffect(() => {
    if (open) iniciarCamara()
    else detenerStream()
    return () => detenerStream()
  }, [open, iniciarCamara, detenerStream])

  if (!open) return null

  const capturar = () => {
    const video = videoRef.current
    if (!video || !video.videoWidth) return
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    canvas.getContext('2d')?.drawImage(video, 0, 0)
    setCapturada(canvas.toDataURL('image/jpeg', 0.92))
    detenerStream()
  }

  const usar = async () => {
    if (!capturada) return
    setProcesando(true)
    try {
      const img = new Image()
      img.src = capturada
      await img.decode()

      const swap = rotacion === 90 || rotacion === 270
      let w = swap ? img.height : img.width
      let h = swap ? img.width : img.height
      const escala = Math.min(1, MAX_LADO / Math.max(w, h))
      w = Math.round(w * escala)
      h = Math.round(h * escala)

      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      if (mejorar) ctx.filter = 'grayscale(1) contrast(1.35) brightness(1.05)'
      ctx.translate(w / 2, h / 2)
      ctx.rotate((rotacion * Math.PI) / 180)
      const dw = (swap ? h : w)
      const dh = (swap ? w : h)
      ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh)

      await new Promise<void>((resolve) => {
        canvas.toBlob(
          (blob) => {
            if (blob) onCapture(new File([blob], `documento-${Date.now()}.jpg`, { type: 'image/jpeg' }))
            resolve()
          },
          'image/jpeg',
          0.9,
        )
      })
      onClose()
    } finally {
      setProcesando(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-label="Escanear documento">
      <div className="flex w-full max-w-md flex-col overflow-hidden rounded-brand-lg bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <h3 className="text-sm font-bold text-heading">Escanear documento</h3>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="rounded p-1 text-brand-muted hover:text-ink">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div data-clarity-mask="true" className="bg-black">
          {errorCamara ? (
            <div className="p-6 text-center text-sm text-white/90">{errorCamara}</div>
          ) : capturada ? (
            <div className="flex max-h-[55vh] items-center justify-center overflow-hidden p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={capturada}
                alt="Documento capturado"
                className={`max-h-[52vh] w-auto transition-transform ${mejorar ? 'grayscale contrast-125' : ''}`}
                style={{ transform: `rotate(${rotacion}deg)` }}
              />
            </div>
          ) : (
            <video ref={videoRef} playsInline muted className="max-h-[55vh] w-full object-contain" />
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 border-t border-line p-3">
          {errorCamara ? (
            <button
              type="button"
              onClick={onClose}
              className="rounded-brand bg-brand-cta px-4 py-2 text-xs font-bold uppercase tracking-wider text-white"
            >
              Subir desde archivos
            </button>
          ) : capturada ? (
            <>
              <button
                type="button"
                onClick={() => setRotacion((r) => (r + 90) % 360)}
                className="flex items-center gap-1.5 rounded-brand border border-line px-3 py-2 text-xs font-semibold text-body hover:bg-surface-1"
              >
                <RotateCw className="h-4 w-4" /> Rotar
              </button>
              <button
                type="button"
                onClick={() => setMejorar((m) => !m)}
                className={`flex items-center gap-1.5 rounded-brand border px-3 py-2 text-xs font-semibold transition-colors ${
                  mejorar ? 'border-brand bg-brand-soft text-brand-text' : 'border-line text-body hover:bg-surface-1'
                }`}
              >
                <Wand2 className="h-4 w-4" /> Mejorar
              </button>
              <button
                type="button"
                onClick={iniciarCamara}
                className="flex items-center gap-1.5 rounded-brand border border-line px-3 py-2 text-xs font-semibold text-body hover:bg-surface-1"
              >
                <RefreshCw className="h-4 w-4" /> Repetir
              </button>
              <button
                type="button"
                onClick={usar}
                disabled={procesando}
                className="flex items-center gap-1.5 rounded-brand bg-brand-cta px-4 py-2 text-xs font-bold uppercase tracking-wider text-white hover:bg-brand disabled:opacity-40"
              >
                <Check className="h-4 w-4" /> {procesando ? 'Guardando…' : 'Usar'}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={capturar}
              className="flex items-center gap-2 rounded-brand bg-brand-cta px-5 py-2.5 text-sm font-bold uppercase tracking-wider text-white hover:bg-brand"
            >
              <Camera className="h-4 w-4" /> Capturar
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
