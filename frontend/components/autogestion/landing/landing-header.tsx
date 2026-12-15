'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { Menu, X } from 'lucide-react'
import { publicAsset } from '@/lib/config'
import { NAV_LINKS, CTA_HREF } from './content'
import { btnPrimary } from './styles'

export function LandingHeader() {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    let ticking = false
    const onScroll = () => {
      if (ticking) return
      ticking = true
      requestAnimationFrame(() => {
        setScrolled((window.scrollY || window.pageYOffset) > 8)
        ticking = false
      })
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open])

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 border-b backdrop-blur-md transition-colors ${
        scrolled
          ? 'border-line bg-white/95 shadow-[0_1px_10px_rgba(28,21,32,0.07)]'
          : 'border-transparent bg-white/85'
      }`}
    >
      <div className="mx-auto flex h-[68px] max-w-[1152px] items-center justify-between gap-4 px-5">
        <Link href="#hero" aria-label="Medical's — Medicina para todos. Volver al inicio">
          <Image
            src={publicAsset('/logo-medicals.webp')}
            alt="Medical's — Medicina para todos"
            width={456}
            height={102}
            className="h-[22px] w-auto"
            priority
            draggable={false}
          />
        </Link>

        {/* Navegación de escritorio */}
        <nav className="hidden items-center gap-7 md:flex" aria-label="Navegación principal">
          {NAV_LINKS.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="text-sm text-[#505353] transition-colors hover:text-brand-text"
            >
              {l.label}
            </a>
          ))}
          <Link
            href={CTA_HREF}
            className={`${btnPrimary} min-h-0 px-5 py-2.5 text-[13px]`}
          >
            Iniciar mi afiliación online
          </Link>
        </nav>

        {/* Botón mobile */}
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-label={open ? 'Cerrar menú' : 'Abrir menú'}
          aria-expanded={open}
          className="flex h-11 w-11 items-center justify-center text-ink md:hidden"
        >
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {/* Panel mobile */}
      <div
        className={`absolute inset-x-0 top-full h-[calc(100svh-68px)] overflow-y-auto border-t border-line bg-white transition-all duration-200 md:hidden ${
          open
            ? 'visible translate-y-0 opacity-100'
            : 'invisible -translate-y-2 opacity-0'
        }`}
      >
        <div className="flex flex-col">
          {NAV_LINKS.map((l) => (
            <a
              key={l.href}
              href={l.href}
              onClick={() => setOpen(false)}
              className="border-b border-line-soft px-6 py-[18px] text-base font-medium text-ink transition-colors hover:bg-surface-2 hover:text-brand-text"
            >
              {l.label}
            </a>
          ))}
          <div className="px-6 pt-7">
            <Link
              href={CTA_HREF}
              onClick={() => setOpen(false)}
              className={`${btnPrimary} w-full`}
            >
              Iniciar mi afiliación online
            </Link>
          </div>
        </div>
      </div>
    </header>
  )
}
