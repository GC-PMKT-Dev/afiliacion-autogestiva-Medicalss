import { FAQ } from './content'
import { section, h2 } from './styles'

export function Faq() {
  return (
    <section id="faq" className={`bg-white ${section}`} aria-labelledby="faq-title">
      <div className="mx-auto max-w-[760px] px-6">
        <h2 id="faq-title" className={`mb-11 text-center ${h2}`}>
          Preguntas frecuentes
        </h2>

        <div className="rounded-brand-lg border-[1.5px] border-line px-6">
          {FAQ.map((item) => (
            <details
              key={item.q}
              name="faq"
              className="group border-b border-line-soft last:border-b-0"
            >
              <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between gap-4 py-5 text-[15px] font-medium leading-[1.5] text-heading transition-colors hover:text-brand-text [&::-webkit-details-marker]:hidden">
                <span>{item.q}</span>
                <span
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-soft transition-transform duration-300 group-open:rotate-45"
                  aria-hidden="true"
                >
                  <svg width="11" height="11" viewBox="0 0 11 11" fill="none" className="text-brand">
                    <path d="M5.5 1.5v8M1.5 5.5h8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                  </svg>
                </span>
              </summary>
              <p className="pb-5 text-sm leading-[1.7] text-body">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}
