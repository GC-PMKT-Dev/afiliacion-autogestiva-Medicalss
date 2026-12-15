import Image from 'next/image'
import { publicAsset } from '@/lib/config'
import { FOOTER } from './content'

export function LandingFooter() {
  return (
    <footer className="bg-footer px-6 py-12 pb-10 text-center">
      <div className="mx-auto max-w-[960px]">
        <p className="mb-7 flex justify-center">
          <Image
            src={publicAsset('/logo-medicals.webp')}
            alt="Medical's — Medicina para todos"
            width={456}
            height={102}
            className="h-[22px] w-auto [filter:brightness(0)_invert(1)]"
            draggable={false}
          />
        </p>
        <p className="text-[clamp(11px,1.5vw,13px)] leading-[1.6] text-white/[0.78]">
          {FOOTER.copy} –{' '}
          <a href={`tel:${FOOTER.tel}`} className="text-white/90 hover:underline">
            {FOOTER.telLabel}
          </a>{' '}
          –{' '}
          <a href={`mailto:${FOOTER.email}`} className="text-white/90 hover:underline">
            {FOOTER.email}
          </a>
        </p>
        <p className="mt-3.5 text-[clamp(10px,1.3vw,11.5px)] text-white/[0.55]">{FOOTER.fine}</p>
      </div>
    </footer>
  )
}
