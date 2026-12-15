'use client'

import { Download, ExternalLink } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'

export function DocumentPreviewDialog({
  open,
  onOpenChange,
  url,
  mime,
  name = 'Documento',
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  url: string | null
  mime: string | null
  name?: string
}) {
  const handleDownload = () => {
    if (!url) return
    const link = document.createElement('a')
    link.href = url
    const extension = mime === 'application/pdf' ? '.pdf' : mime?.startsWith('image/') ? `.${mime.split('/')[1]}` : ''
    link.download = `${name.replace(/[^a-zA-Z0-9]/g, '_')}${extension}`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{name}</DialogTitle>
        </DialogHeader>

        <div className="max-h-[70vh] overflow-auto">
          {!url || !mime ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No se pudo cargar el documento para previsualización.
            </p>
          ) : mime.startsWith('image/') ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt={name} className="mx-auto max-h-[65vh] w-auto object-contain" />
          ) : mime === 'application/pdf' ? (
            <iframe src={url} title={name} className="h-[65vh] w-full rounded-lg border" />
          ) : (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Este tipo de archivo no se puede previsualizar.
            </p>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => window.open(url ?? '', '_blank')} disabled={!url}>
            <ExternalLink /> Abrir en pestaña nueva
          </Button>
          <Button onClick={handleDownload} disabled={!url}>
            <Download /> Descargar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
