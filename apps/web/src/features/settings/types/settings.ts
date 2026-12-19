import type { Locale, ThemePreference } from '@/app/providers/PreferencesContext'

export interface PreferenceInput {
  locale: Locale
  theme: ThemePreference
}

export interface PersonalProfileInput {
  first_name: string
  last_name: string
}
