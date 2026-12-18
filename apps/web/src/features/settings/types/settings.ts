import type { Locale, ThemePreference } from '@/app/providers/PreferencesContext'
import type { CompanyProfileInput } from '@/features/companies/types/companies'

export interface AccountPreferences {
  locale: Locale | null
  theme: ThemePreference | null
}

export interface PreferenceInput {
  locale: Locale
  theme: ThemePreference
}

export interface PersonalProfileInput {
  first_name: string
  last_name: string
}

export interface CompanySettingsProfile extends CompanyProfileInput {
  id: string
  slug: string
}
