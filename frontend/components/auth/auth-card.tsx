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
  const headerColor = {
    primary: 'bg-primary text-primary-foreground',
    success: 'bg-emerald-600 text-white',
    destructive: 'bg-destructive text-white',
  }[variant]

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40 p-4">
      <Card className={cn('w-full max-w-md gap-0 py-0', className)}>
        <div className={cn('flex flex-col items-center gap-3 rounded-t-xl px-6 py-8', headerColor)}>
          {/* publicAsset: la app se sirve bajo basePath y con images.unoptimized
              next/image no le antepone el prefijo a un src absoluto. */}
          <Image
            src={publicAsset('/logo-medicals-autogestion-white.png')}
            alt="Medicals Autogestión"
            width={813}
            height={357}
            className="h-16 w-auto"
            priority
          />
          <h1 className="text-lg font-semibold">{title}</h1>
        </div>
        <CardContent className="px-6 py-6">{children}</CardContent>
      </Card>
    </div>
  )
}
