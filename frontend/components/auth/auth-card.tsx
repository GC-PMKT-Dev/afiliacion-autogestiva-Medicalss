import Image from 'next/image'
import { Card, CardContent } from '@/components/ui/card'
import { publicAsset } from '@/lib/config'
import { cn } from '@/lib/utils'

export function AuthCard({
  title,
  variant = 'primary',
  className,
  children,
}: {
  title: string
  variant?: 'primary' | 'success' | 'destructive'
  className?: string
  children: React.ReactNode
}) {
  // Header violeta de marca (#660E80) con el logo blanco; los botones del
  // formulario heredan --primary negro de .tema-cober (design system Cober).
  const headerColor = {
    primary: 'bg-brand text-white',
    success: 'bg-success text-white',
    destructive: 'bg-destructive text-white',
  }[variant]

  return (
    <div className="tema-cober flex min-h-screen items-center justify-center bg-brand-50 p-4">
      <Card className={cn('w-full max-w-md gap-0 py-0', className)}>
        <div className={cn('flex flex-col items-center gap-3 rounded-t-xl px-6 py-8', headerColor)}>
          {/* publicAsset: la app se sirve bajo basePath y con images.unoptimized
              next/image no le antepone el prefijo a un src absoluto. */}
          <Image
            src={publicAsset('/logo-cober-white.svg')}
            alt="Cober Autogestión"
            width={142}
            height={64}
            className="h-14 w-auto"
            priority
          />
          <h1 className="text-lg font-semibold">{title}</h1>
        </div>
        <CardContent className="px-6 py-6">{children}</CardContent>
      </Card>
    </div>
  )
}
