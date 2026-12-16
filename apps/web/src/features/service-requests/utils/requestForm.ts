import { readField } from '@/features/auth/utils/authForm'
import type { CompanyCopy } from '@/features/companies/hooks/useCompanyCopy'
import { companyErrorMessage } from '@/features/companies/utils/companyErrors'
import type { ApiFailure } from '@/shared/lib/api/errors'

import type { RequestCopy } from '../hooks/useRequestCopy'
import type {
  PublicRequestInput,
  RequestAction,
  RequestInput,
  TransitionInput,
} from '../types/serviceRequests'

export function field(form: FormData, key: string): string {
  return readField(form, key).trim()
}

export function buildRequestInput(
  form: FormData,
  customerId: string,
  locationId: string,
): RequestInput {
  return {
    subject: field(form, 'subject'),
    description: field(form, 'description'),
    customer_id: customerId,
    customer_address_id: locationId,
  }
}

export function buildPublicInput(form: FormData, key: string): PublicRequestInput {
  return {
    contact_name: field(form, 'contact_name'),
    email: field(form, 'email').toLowerCase(),
    phone: field(form, 'phone') || null,
    street: field(form, 'street'),
    house_number: field(form, 'house_number'),
    postal_code: field(form, 'postal_code'),
    city: field(form, 'city'),
    country_code: field(form, 'country_code').toUpperCase(),
    subject: field(form, 'subject'),
    description: field(form, 'description'),
    submission_key: key,
  }
}

export function needsReason(action: RequestAction): boolean {
  return action === 'reject' || action === 'hold' || action === 'cancel'
}

export function buildTransitionInput(form: FormData, action: RequestAction): TransitionInput {
  return {
    reason: field(form, 'reason') || null,
    ...(action === 'hold'
      ? { expected_resume_date: field(form, 'expected_resume_date') || null }
      : {}),
  }
}

export function requestError(
  failure: ApiFailure,
  copy: RequestCopy,
  common: CompanyCopy,
  publicSubmission = false,
): string {
  if (failure.status === 409) return publicSubmission ? copy.publicConflict : copy.conflict
  return companyErrorMessage(failure, common)
}

export function requestFieldError(
  failure: ApiFailure | null,
  name: string,
  copy: RequestCopy,
): string | undefined {
  return failure?.fieldErrors[name]?.length ? copy.invalidField : undefined
}

export function newSubmissionKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

export function tokenFromHash(hash: string): string | null {
  const match = /^#token=([0-9a-f]{64})$/.exec(hash)
  return match?.[1] ?? null
}

export function trackingPath(token: string): string | null {
  return /^[0-9a-f]{64}$/.test(token) ? `/track#token=${token}` : null
}

export function parseTrackingInput(value: string): string | null {
  const input = value.trim()
  const direct = trackingPath(input)
  if (direct) return direct
  // Accept an existing tracking link, but never navigate to the supplied origin.
  const hash = input.slice(input.indexOf('#'))
  const token = tokenFromHash(hash)
  return token ? trackingPath(token) : null
}
