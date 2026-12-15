import Image from 'next/image'
import { publicAsset } from '@/lib/config'
import { STATS, FEATURES, type FeatureIcon } from './content'
import { Reveal } from './reveal'
import { container, section, h2 } from './styles'

function FeatureGlyph({ name }: { name: FeatureIcon }) {
  const common = {
    width: 20,
    height: 20,
    viewBox: '0 0 20 20',
    fill: 'none',
    'aria-hidden': true,
    stroke: '#CE4A88',
    strokeWidth: 1.4,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  }
  switch (name) {
    case 'red':
      return (
        <svg {...common}>
          <path d="M10 3C6 3 3 6 3 10c0 5.5 7 9.5 7 9.5s7-4 7-9.5c0-4-3-7-7-7zm0 9a2 2 0 100-4 2 2 0 000 4z" />
        </svg>
      )
    case 'online':
      return (
        <svg {...common}>
          <path d="M3 5h14a1 1 0 011 1v8a1 1 0 01-1 1H3a1 1 0 01-1-1V6a1 1 0 011-1zm7 11v2M7 19h6" />
        </svg>
      )
    case 'atencion':
      return (
        <svg {...common}>
          <path d="M10 1l2 6h6L13 11l2 6-5-3.5L5 17l2-6L2 7h6z" />
        </svg>
      )
    case 'experiencia':
      return (
        <svg {...common}>
          <path d="M10 2a8 8 0 100 16A8 8 0 0010 2zm-1 11l-3-3 1.4-1.4L9 10.2l4.6-4.6L15 7l-6 6z" />
        </svg>
      )
  }
}

export function SobreMedicals() {
  return (
    <section className={`bg-surface-2 ${section}`} aria-labelledby="about-title">
      <div className={container}>
        <div className="grid grid-cols-1 items-center gap-10 md:grid-cols-2 lg:gap-16">
          <Reveal className="order-2 md:order-1">
            <figure className="overflow-hidden rounded-brand-xl shadow-[0_12px_48px_rgba(28,21,32,0.11)]">
              <Image
                src={publicAsset('/img/content/salud-familia-900.webp')}
                alt="Familia con cobertura de Medical's compartiendo un momento en su casa"
                width={900}
                height={675}
                className="aspect-[4/3] w-full object-cover"
              />
            </figure>

            <dl className="mt-3.5 grid grid-cols-4 overflow-hidden rounded-[12px] border-[1.5px] border-line">
              {STATS.map((s, i) => (
                <div
                  key={s.dd}
                  className={`bg-white px-1.5 py-3.5 text-center ${i > 0 ? 'border-l border-line' : ''}`}
                >
                  <dt className="text-lg font-bold tracking-[-0.02em] text-brand-text">{s.dt}</dt>
                  <dd className="mt-[3px] text-[10px] font-medium leading-[1.3] text-brand-muted">
                    {s.dd}
                  </dd>
                </div>
              ))}
            </dl>
          </Reveal>

          <Reveal className="order-1 md:order-2">
            <h2 id="about-title" className={`mb-9 ${h2}`}>
              Medical&apos;s, <span className="text-brand-text">más cerca tuyo</span>
            </h2>
            <ul className="flex flex-col gap-[22px]">
              {FEATURES.map((f) => (
                <li key={f.title} className="flex items-start gap-3.5">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-brand-soft">
                    <FeatureGlyph name={f.icon} />
                  </span>
                  <div>
                    <h3 className="mb-1 text-sm font-semibold text-heading">{f.title}</h3>
                    <p className="text-[13px] leading-[1.6] text-body">{f.body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
