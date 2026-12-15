import { deCustomers } from '@/i18n/locales/de/customers'
import { enCustomers } from '@/i18n/locales/en/customers'
import { usePreferences } from '@/shared/hooks/usePreferences'

export type CustomerCopy = typeof deCustomers

export function useCustomerCopy(): CustomerCopy {
  const { locale } = usePreferences()
  return locale === 'en' ? enCustomers : deCustomers
}
