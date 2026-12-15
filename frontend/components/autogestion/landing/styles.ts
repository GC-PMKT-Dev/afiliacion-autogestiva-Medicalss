// Clases compartidas del landing — calcadas de las clases .btn / .section /
// .container de public/lp/assets/css/medicals.css.

export const btnBase =
  'inline-flex min-h-[48px] items-center justify-center gap-2 rounded-brand px-7 py-[13px] text-center text-sm font-semibold uppercase tracking-[0.04em] no-underline transition-all'

export const btnPrimary =
  `${btnBase} bg-brand-cta text-white shadow-[0_4px_14px_rgba(196,64,126,0.22)] hover:-translate-y-px hover:bg-brand hover:shadow-[0_8px_22px_rgba(196,64,126,0.3)] active:translate-y-0`

export const btnOnbrand =
  `${btnBase} bg-white text-brand-text hover:-translate-y-px hover:shadow-[0_8px_22px_rgba(0,0,0,0.16)]`

export const btnLg = 'min-h-[52px] px-8 py-[15px]'
export const btnBlock = 'w-full'

export const container = 'mx-auto w-full max-w-[1152px] px-6'
export const section = 'py-[72px] pb-20'

export const h2 =
  'text-[clamp(1.5rem,3vw,2.25rem)] font-bold leading-[1.2] tracking-[-0.025em] text-heading'

export const eyebrow =
  'text-[11px] font-semibold uppercase tracking-[0.1em] text-brand-text'
