// Aparición suave al montar (equivalente a .reveal / .is-in del sitio de marca).
// Usa tw-animate-css (ya importado en app/globals.css) con la variante
// `motion-safe:`, así respeta prefers-reduced-motion y NO necesita JS: si el CSS
// no corre, el contenido queda visible igual.

type Tag = 'div' | 'section' | 'li' | 'ol' | 'ul'

export function Reveal({
  children,
  className = '',
  delay = 0,
  as: Component = 'div',
}: {
  children: React.ReactNode
  className?: string
  delay?: number
  as?: Tag
}) {
  return (
    <Component
      className={`${className} motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-3 motion-safe:fill-mode-both motion-safe:duration-500 motion-safe:ease-out`.trim()}
      style={delay ? { animationDelay: `${delay}ms` } : undefined}
    >
      {children}
    </Component>
  )
}
