import { deTechnicians } from '@/i18n/locales/de/technicians'
import { enTechnicians } from '@/i18n/locales/en/technicians'
import { usePreferences } from '@/shared/hooks/usePreferences'

export type TechnicianCopy = typeof deTechnicians
export function useTechnicianCopy(): TechnicianCopy {
  const { locale } = usePreferences()
  return locale === 'en' ? enTechnicians : deTechnicians
}
