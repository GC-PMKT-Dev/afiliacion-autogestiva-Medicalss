'use client'

import Link from 'next/link'
import { trackEvent } from '@/lib/analytics'
import { CTA_HREF } from './content'

/** CTA de la landing que emite el evento de funnel al hacer click. */
export function CtaLink({
  location,
  className,
  children,
}: {
  location: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <Link
      href={CTA_HREF}
      className={className}
      onClick={() => trackEvent('landing_cta_click', { location })}
    >
      {children}
    </Link>
  )
}
