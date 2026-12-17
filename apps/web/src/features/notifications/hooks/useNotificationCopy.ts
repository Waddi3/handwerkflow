import { deNotifications } from '@/i18n/locales/de/notifications'
import { enNotifications } from '@/i18n/locales/en/notifications'
import { usePreferences } from '@/shared/hooks/usePreferences'

export type NotificationCopy = typeof deNotifications

export function useNotificationCopy(): NotificationCopy {
  const { locale } = usePreferences()
  return locale === 'en' ? enNotifications : deNotifications
}
