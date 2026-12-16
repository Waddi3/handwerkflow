import { deScheduling } from '@/i18n/locales/de/scheduling'
import { enScheduling } from '@/i18n/locales/en/scheduling'
import { usePreferences } from '@/shared/hooks/usePreferences'

export type SchedulingCopy = typeof deScheduling
export function useSchedulingCopy(): SchedulingCopy {
  const { locale } = usePreferences()
  return locale === 'en' ? enScheduling : deScheduling
}
