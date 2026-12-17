import { deAttachments } from '@/i18n/locales/de/attachments'
import { enAttachments } from '@/i18n/locales/en/attachments'
import { usePreferences } from '@/shared/hooks/usePreferences'

export function useAttachmentCopy(): typeof deAttachments {
  const { locale } = usePreferences()
  return locale === 'en' ? enAttachments : deAttachments
}
