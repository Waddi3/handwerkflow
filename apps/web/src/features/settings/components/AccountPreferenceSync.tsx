import { useEffect } from 'react'

import { useAuth } from '@/features/auth/hooks/useAuth'
import { usePreferences } from '@/shared/hooks/usePreferences'

// Apply saved account values only when the authenticated session is restored or refreshed.
// Unset values preserve existing device preferences; header changes remain local.
export function AccountPreferenceSync() {
  const { session } = useAuth()
  const { setLocale, setTheme } = usePreferences()
  const user = session.status === 'authenticated' ? session.user : null

  useEffect(() => {
    if (!user?.email_verified) return
    const locale = user.preferences?.locale
    const theme = user.preferences?.theme
    if (locale === 'de' || locale === 'en') setLocale(locale)
    if (theme === 'light' || theme === 'dark' || theme === 'system') setTheme(theme)
  }, [user, setLocale, setTheme])

  return null
}
