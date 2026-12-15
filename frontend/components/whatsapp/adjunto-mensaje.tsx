import { Download, FileIcon } from 'lucide-react'

// Si el mensaje no trae el tipo MIME, se deduce de la extensión del archivo.
const POR_EXTENSION: Record<string, string> = {
  ogg: 'audio/ogg',
  oga: 'audio/ogg',
  opus: 'audio/ogg',
  mp3: 'audio/mpeg',
  aac: 'audio/aac',
  amr: 'audio/amr',
  m4a: 'audio/mp4',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
  mp4: 'video/mp4',
  '3gp': 'video/3gpp',
}

function tipoDe(url: string, tipo?: string | null, nombre?: string | null) {
  if (tipo) return tipo.toLowerCase()
  const ext = (nombre || url).split('?')[0].split('.').pop()?.toLowerCase() ?? ''
  return POR_EXTENSION[ext] ?? ''
}

/**
 * Adjunto de un mensaje de WhatsApp: los audios se escuchan acá mismo (con
 * descarga de respaldo: las notas de voz son OGG/Opus y algún Safari viejo no
 * las reproduce), las imágenes se ven en miniatura y el resto es un enlace.
 */
export function AdjuntoMensaje({
  url,
  tipo,
  nombre,
}: {
  url?: string | null
  tipo?: string | null
  nombre?: string | null
}) {
  if (!url) return null
  const t = tipoDe(url, tipo, nombre)
  const enlace = 'inline-flex items-center gap-1 text-xs font-medium underline underline-offset-2 opacity-80 hover:opacity-100'

  if (t.startsWith('audio/')) {
    return (
      <div className="mt-2 space-y-1">
        <audio controls preload="metadata" src={url} className="h-10 w-64 max-w-full">
          Tu navegador no puede reproducir este audio.
        </audio>
        <a href={url} download className={enlace}>
          <Download className="size-3" /> Descargar audio
        </a>
      </div>
    )
  }
  if (t.startsWith('image/')) {
    return (
      <a href={url} target="_blank" rel="noopener noreferrer" className="mt-2 block">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt={nombre ?? 'Imagen adjunta'} className="max-h-48 rounded-md border object-contain" />
      </a>
    )
  }
  if (t.startsWith('video/')) {
    return <video controls preload="metadata" src={url} className="mt-2 max-h-56 max-w-full rounded-md" />
  }
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className={`mt-2 ${enlace}`}>
      <FileIcon className="size-3" /> {nombre ?? 'Archivo adjunto'}
    </a>
  )
}
