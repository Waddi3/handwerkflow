import { createContext } from 'react'

export type ThemePreference = 'light' | 'dark' | 'system'
export type Locale = 'de' | 'en'

export interface PreferencesContextValue {
  theme: ThemePreference
  locale: Locale
  setTheme(theme: ThemePreference): void
  setLocale(locale: Locale): void
}

export const PreferencesContext = createContext<PreferencesContextValue | null>(null)
