import { deServiceRequests } from '@/i18n/locales/de/serviceRequests'
import { enServiceRequests } from '@/i18n/locales/en/serviceRequests'
import { usePreferences } from '@/shared/hooks/usePreferences'

export type RequestCopy = typeof deServiceRequests

export function useRequestCopy(): RequestCopy {
  const { locale } = usePreferences()
  return locale === 'en' ? enServiceRequests : deServiceRequests
}
