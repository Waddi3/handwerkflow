import type { ApiFailure } from '@/shared/lib/api/errors'
import type { CompanyCopy } from '../hooks/useCompanyCopy'

export function companyErrorMessage(failure: ApiFailure, copy: CompanyCopy): string {
  if (failure.code === 'NETWORK_ERROR') return copy.unavailable
  switch (failure.status) {
    case 401:
      return copy.unauthorized
    case 403:
    case 404:
      return copy.accessDenied
    case 409:
      return copy.conflict
    case 419:
      return copy.sessionExpired
    case 422:
      return copy.validation
    case 429:
      return copy.rateLimit
    case 503:
      return copy.unavailable
    default:
      return copy.error
  }
}

export function fieldError(
  failure: ApiFailure | null,
  name: string,
  copy: CompanyCopy,
): string | undefined {
  if (!failure?.fieldErrors[name]?.length) return undefined
  return name === 'slug' ? copy.invalidSlug : copy.invalidField
}
