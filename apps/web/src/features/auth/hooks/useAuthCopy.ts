import { deAuth } from '@/i18n/locales/de/auth'
import { enAuth } from '@/i18n/locales/en/auth'
import { usePreferences } from '@/shared/hooks/usePreferences'

export type AuthCopy = typeof deAuth

export function useAuthCopy(): AuthCopy {
  const { locale } = usePreferences()

  return locale === 'en' ? enAuth : deAuth
}
