import { deCompanies } from '@/i18n/locales/de/companies'
import { enCompanies } from '@/i18n/locales/en/companies'
import { usePreferences } from '@/shared/hooks/usePreferences'

export type CompanyCopy = typeof deCompanies

export function useCompanyCopy(): CompanyCopy {
  const { locale } = usePreferences()
  return locale === 'en' ? enCompanies : deCompanies
}
