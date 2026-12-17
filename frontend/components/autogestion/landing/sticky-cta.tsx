'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { CTA_HREF } from './content'
import { btnPrimary, btnBlock } from './styles'

// CTA fija inferior, solo mobile. Aparece cuando el hero sale de viewport y se
// oculta sobre el footer (equivalente a .sticky-cta de medicals.js).
export function StickyCta() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const hero = document.getElementById('hero')
    const footer = document.querySelector('footer')
    if (!hero) return

    let heroOut = false
    let footerIn = false
    const sync = () => setVisible(heroOut && !footerIn)

    const io1 = new IntersectionObserver(
      ([e]) => {
        heroOut = !e.isIntersecting
        sync()
      },
      { rootMargin: '-40% 0px 0px 0px' },
    )
    io1.observe(hero)

    let io2: IntersectionObserver | undefined
    if (footer) {
      io2 = new IntersectionObserver(
        ([e]) => {
          footerIn = e.isIntersecting
          sync()
        },
        { rootMargin: '0px 0px -10% 0px' },
      )
      io2.observe(footer)
    }

    return () => {
      io1.disconnect()
      io2?.disconnect()
    }
  }, [])

  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 px-4 pb-[max(10px,env(safe-area-inset-bottom))] pt-2.5 shadow-[0_-2px_16px_rgba(18,18,18,0.07)] backdrop-blur-md transition-all duration-300 md:hidden ${
        visible ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-full opacity-0'
      }`}
    >
      <Link
        href={CTA_HREF}
        tabIndex={visible ? undefined : -1}
        className={`${btnPrimary} ${btnBlock}`}
      >
        Iniciar mi afiliación online
      </Link>
    </div>
  )
}
