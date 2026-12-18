import { deSettings } from '@/i18n/locales/de/settings'
import { enSettings } from '@/i18n/locales/en/settings'
import { usePreferences } from '@/shared/hooks/usePreferences'

export function useSettingsCopy(): typeof deSettings {
  return usePreferences().locale === 'en' ? enSettings : deSettings
}
