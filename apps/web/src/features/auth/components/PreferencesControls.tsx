import { Globe, Monitor, Moon, Sun } from 'lucide-react'

import { usePreferences } from '@/shared/hooks/usePreferences'

import { useAuthCopy } from '../hooks/useAuthCopy'

export function PreferencesControls() {
  const { locale, setLocale, theme, setTheme } = usePreferences()
  const copy = useAuthCopy()
  const ThemeIcon = theme === 'dark' ? Moon : theme === 'light' ? Sun : Monitor

  return (
    <div className="auth-preferences">
      <div className="preference-control">
        <Globe aria-hidden="true" size={16} strokeWidth={1.75} />
        <select
          aria-label={copy.language}
          value={locale}
          onChange={(event) => {
            const value = event.currentTarget.value
            if (value === 'de' || value === 'en') setLocale(value)
          }}
        >
          <option value="de">Deutsch</option>
          <option value="en">English</option>
        </select>
      </div>
      <div className="preference-control">
        <ThemeIcon aria-hidden="true" size={16} strokeWidth={1.75} />
        <select
          aria-label={copy.appearance}
          value={theme}
          onChange={(event) => {
            const value = event.currentTarget.value
            if (value === 'light' || value === 'dark' || value === 'system') setTheme(value)
          }}
        >
          <option value="system">{copy.system}</option>
          <option value="light">{copy.light}</option>
          <option value="dark">{copy.dark}</option>
        </select>
      </div>
    </div>
  )
}
