import { deWorkOrders } from '@/i18n/locales/de/workOrders'
import { enWorkOrders } from '@/i18n/locales/en/workOrders'
import { usePreferences } from '@/shared/hooks/usePreferences'

export type WorkOrderCopy = typeof deWorkOrders

export function useWorkOrderCopy(): WorkOrderCopy {
  const { locale } = usePreferences()
  return locale === 'en' ? enWorkOrders : deWorkOrders
}
