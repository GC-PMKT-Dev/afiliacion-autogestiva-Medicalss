'use client'

import { Check, X } from 'lucide-react'
import { getPasswordRequirements, getPasswordStrength } from '@/lib/password'

function Requirement({ met, text }: { met: boolean; text: string }) {
  return (
    <div className="flex items-center gap-2 text-sm">
      {met ? (
        <Check className="size-3.5 shrink-0 text-emerald-600" />
      ) : (
        <X className="size-3.5 shrink-0 text-muted-foreground" />
      )}
      <span className={met ? 'text-foreground' : 'text-muted-foreground'}>{text}</span>
    </div>
  )
}

export function PasswordRequirements({ password }: { password: string }) {
  const requirements = getPasswordRequirements(password)
  const strength = getPasswordStrength(password)

  return (
    <div className="mt-2 space-y-3 rounded-lg border bg-muted/30 p-3">
      <div>
        <div className="mb-1 flex items-center justify-between text-sm font-medium">
          <span>Fortaleza</span>
          <span>{strength.text}</span>
        </div>
        <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
          <div
            className={`h-full transition-all ${strength.colorClass}`}
            style={{ width: `${(strength.level / 4) * 100}%` }}
          />
        </div>
      </div>
      <div className="space-y-1">
        <Requirement met={requirements.length} text="Entre 8 y 128 caracteres" />
        <Requirement met={requirements.lowercase} text="Al menos una letra minúscula (a-z)" />
        <Requirement met={requirements.uppercase} text="Al menos una letra mayúscula (A-Z)" />
        <Requirement met={requirements.number} text="Al menos un número (0-9)" />
        <Requirement met={requirements.special} text="Al menos un símbolo especial (!@#$%^&*)" />
      </div>
    </div>
  )
}
