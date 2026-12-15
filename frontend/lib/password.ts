export interface PasswordRequirements {
  length: boolean
  lowercase: boolean
  uppercase: boolean
  number: boolean
  special: boolean
}

export function getPasswordRequirements(password: string): PasswordRequirements {
  return {
    length: password.length >= 8 && password.length <= 128,
    lowercase: /[a-z]/.test(password),
    uppercase: /[A-Z]/.test(password),
    number: /\d/.test(password),
    special: /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password),
  }
}

export interface PasswordStrength {
  level: number
  text: string
  colorClass: string
}

export function getPasswordStrength(password: string): PasswordStrength {
  const requirements = getPasswordRequirements(password)
  const met = Object.values(requirements).filter(Boolean).length

  if (met === 0) return { level: 0, text: '', colorClass: '' }
  if (met <= 2) return { level: 1, text: 'Débil', colorClass: 'bg-destructive' }
  if (met <= 3) return { level: 2, text: 'Regular', colorClass: 'bg-amber-500' }
  if (met <= 4) return { level: 3, text: 'Buena', colorClass: 'bg-orange-500' }
  return { level: 4, text: 'Muy fuerte', colorClass: 'bg-emerald-600' }
}

export function validatePassword(password: string): string | null {
  const requirements = getPasswordRequirements(password)
  if (!requirements.length) return 'La contraseña debe tener entre 8 y 128 caracteres'
  if (!requirements.lowercase) return 'La contraseña debe contener al menos una letra minúscula'
  if (!requirements.uppercase) return 'La contraseña debe contener al menos una letra mayúscula'
  if (!requirements.number) return 'La contraseña debe contener al menos un número'
  if (!requirements.special) return 'La contraseña debe contener al menos un símbolo especial'
  return null
}
