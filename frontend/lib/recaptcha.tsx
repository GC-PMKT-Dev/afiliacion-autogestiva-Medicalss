'use client'

// Wrapper de react-google-recaptcha-v3.
// Con NEXT_PUBLIC_RECAPTCHA_DISABLED=1 (entornos de testing) no se carga el
// script de Google y executeRecaptcha devuelve un token dummy; el backend debe
// correr con RECAPTCHA_BYPASS=1 para aceptarlo. Sin el flag, es el paquete tal cual.
import type { ReactNode } from 'react'
import {
  GoogleReCaptchaProvider as RealProvider,
  useGoogleReCaptcha as useRealGoogleReCaptcha,
} from 'react-google-recaptcha-v3'

export const RECAPTCHA_DISABLED = process.env.NEXT_PUBLIC_RECAPTCHA_DISABLED === '1'

const executeDummy = async (_action?: string) => 'recaptcha-disabled'

function DisabledProvider({ children }: { reCaptchaKey: string; children: ReactNode }) {
  return <>{children}</>
}

function useDisabledGoogleReCaptcha() {
  return { executeRecaptcha: executeDummy }
}

export const GoogleReCaptchaProvider = RECAPTCHA_DISABLED ? DisabledProvider : RealProvider
export const useGoogleReCaptcha = RECAPTCHA_DISABLED ? useDisabledGoogleReCaptcha : useRealGoogleReCaptcha
