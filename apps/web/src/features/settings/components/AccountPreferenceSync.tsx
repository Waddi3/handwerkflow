import { useEffect } from 'react'

import { useAuth } from '@/features/auth/hooks/useAuth'
import { usePreferences } from '@/shared/hooks/usePreferences'

// Apply saved values on verified sign-in or when the stored preferences change.
// Unset values preserve existing device preferences; header changes remain local.
export function AccountPreferenceSync() {
  const { session } = useAuth()
  const { setLocale, setTheme } = usePreferences()
  const user =
    session.status === 'authenticated' && session.user.email_verified ? session.user : null
  const accountId = user?.id
  const locale = user?.preferences?.locale
  const theme = user?.preferences?.theme

  useEffect(() => {
    if (!accountId) return
    if (locale === 'de' || locale === 'en') setLocale(locale)
    if (theme === 'light' || theme === 'dark' || theme === 'system') setTheme(theme)
  }, [accountId, locale, theme, setLocale, setTheme])

  return null
}
