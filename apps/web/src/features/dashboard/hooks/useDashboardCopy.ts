import { deDashboard } from '@/i18n/locales/de/dashboard'
import { enDashboard } from '@/i18n/locales/en/dashboard'
import { usePreferences } from '@/shared/hooks/usePreferences'

export type DashboardCopy = typeof deDashboard

export function useDashboardCopy(): DashboardCopy {
  const { locale } = usePreferences()
  return locale === 'en' ? enDashboard : deDashboard
}
