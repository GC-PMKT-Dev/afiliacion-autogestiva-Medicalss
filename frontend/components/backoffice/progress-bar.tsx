import { cn } from '@/lib/utils'

/** Barra de avance simple (0-100), con color según el tramo de progreso. */
export function ProgressBar({ value, className }: { value: number; className?: string }) {
  const pct = Math.min(100, Math.max(0, Math.round(value)))
  const tone =
    pct >= 100
      ? 'bg-success'
      : pct >= 75
        ? 'bg-primary'
        : pct >= 50
          ? 'bg-info'
          : pct >= 25
            ? 'bg-warning'
            : 'bg-destructive'

  return (
    <div className={cn('flex items-center gap-2', className)}>
      <div className="h-1.5 w-full min-w-16 overflow-hidden rounded-full bg-muted">
        <div className={cn('h-full rounded-full transition-all', tone)} style={{ width: `${pct}%` }} />
      </div>
      <span className="w-9 shrink-0 text-right text-xs font-semibold tabular-nums">{pct}%</span>
    </div>
  )
}
