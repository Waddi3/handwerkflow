import { readField } from '@/features/auth/utils/authForm'
import type { CompanyCopy } from '@/features/companies/hooks/useCompanyCopy'
import { companyErrorMessage } from '@/features/companies/utils/companyErrors'
import type { ApiFailure } from '@/shared/lib/api/errors'

import type { CustomerCopy } from '../hooks/useCustomerCopy'
import type { CustomerAddressInput, CustomerProfileInput, CustomerType } from '../types/customers'

function nullable(form: FormData, key: string): string | null {
  return readField(form, key).trim() || null
}

export function readCustomerProfile(form: FormData, type: CustomerType): CustomerProfileInput {
  return {
    type,
    first_name: nullable(form, 'first_name'),
    last_name: nullable(form, 'last_name'),
    business_name: type === 'business' ? nullable(form, 'business_name') : null,
    email: nullable(form, 'email')?.toLowerCase() ?? null,
    phone: nullable(form, 'phone'),
  }
}

export function readCustomerAddress(form: FormData): CustomerAddressInput {
  return {
    label: nullable(form, 'label'),
    street: readField(form, 'street').trim(),
    house_number: nullable(form, 'house_number'),
    postal_code: readField(form, 'postal_code').trim(),
    city: readField(form, 'city').trim(),
    country_code: readField(form, 'country_code').trim().toUpperCase(),
  }
}

export function customerErrorMessage(
  failure: ApiFailure,
  copy: CustomerCopy,
  common: CompanyCopy,
): string {
  return failure.status === 409 ? copy.conflict : companyErrorMessage(failure, common)
}

export function customerFieldError(
  failure: ApiFailure | null,
  field: string,
  copy: CustomerCopy,
): string | undefined {
  return failure?.fieldErrors[field]?.length ? copy.invalidField : undefined
}
