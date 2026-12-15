'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { Search } from 'lucide-react'
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { Kbd } from '@/components/kbd'
import { BACKOFFICE_NAV } from '@/components/backoffice/nav'

/** Buscador ⌘K del topbar: salta a las secciones del back office. */
export function BackofficeSearch() {
  const [open, setOpen] = React.useState(false)
  const router = useRouter()

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpen((prev) => !prev)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  function go(href: string) {
    setOpen(false)
    router.push(href)
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Buscar"
        className="flex h-8 items-center gap-2 rounded-lg border border-input bg-card px-2.5 text-[11px] text-muted-foreground transition-colors hover:border-ring/40 hover:text-foreground"
      >
        <Search className="size-4 shrink-0" />
        <span className="hidden sm:inline">Buscar</span>
        <Kbd className="ml-5 hidden sm:inline-flex">⌘K</Kbd>
      </button>

      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        title="Búsqueda del back office"
        description="Ir a una sección del panel."
      >
        <CommandInput placeholder="Ir a una sección…" />
        <CommandList>
          <CommandEmpty>No se encontraron resultados.</CommandEmpty>
          <CommandGroup heading="Workspace">
            {BACKOFFICE_NAV.map((item) => (
              <CommandItem
                key={item.href}
                value={`${item.title} ${item.pageTitle}`}
                onSelect={() => go(item.href)}
              >
                <item.icon />
                {item.title}
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  )
}
