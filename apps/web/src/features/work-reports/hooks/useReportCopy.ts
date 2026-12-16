import { deWorkReports } from '@/i18n/locales/de/workReports'
import { enWorkReports } from '@/i18n/locales/en/workReports'
import { usePreferences } from '@/shared/hooks/usePreferences'
export type ReportCopy = typeof deWorkReports
export function useReportCopy(): ReportCopy {
  const { locale } = usePreferences()
  return locale === 'en' ? enWorkReports : deWorkReports
}
