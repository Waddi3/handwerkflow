import { useEffect, useMemo, useState } from 'react'
import type { PropsWithChildren } from 'react'

import { PreferencesContext } from './PreferencesContext'
import type { Locale, ThemePreference } from './PreferencesContext'

const themeKey = 'handwerkflow.theme'
const localeKey = 'handwerkflow.locale'

function readPreference(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function persistPreference(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // Appearance still works when browser storage is unavailable.
  }
}

function initialTheme(): ThemePreference {
  const saved = readPreference(themeKey)
  return saved === 'light' || saved === 'dark' ? saved : 'system'
}

function initialLocale(): Locale {
  return readPreference(localeKey) === 'en' ? 'en' : 'de'
}

export function PreferencesProvider({ children }: PropsWithChildren) {
  const [theme, setTheme] = useState<ThemePreference>(initialTheme)
  const [locale, setLocale] = useState<Locale>(initialLocale)

  useEffect(() => {
    const media =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null

    function applyTheme() {
      const isDark = theme === 'dark' || (theme === 'system' && media?.matches === true)
      document.documentElement.classList.toggle('dark', isDark)
    }

    applyTheme()
    persistPreference(themeKey, theme)

    media?.addEventListener('change', applyTheme)

    return () => media?.removeEventListener('change', applyTheme)
  }, [theme])

  useEffect(() => {
    document.documentElement.lang = locale
    persistPreference(localeKey, locale)
  }, [locale])

  const value = useMemo(() => ({ theme, locale, setTheme, setLocale }), [theme, locale])

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>
}
