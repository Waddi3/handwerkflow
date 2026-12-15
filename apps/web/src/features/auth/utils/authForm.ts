import type { ApiFailure } from '@/shared/lib/api/errors'

import type { AuthCopy } from '../hooks/useAuthCopy'

export function readField(form: FormData, key: string): string {
  const value = form.get(key)

  return typeof value === 'string' ? value : ''
}

export function validateNewPassword(
  password: string,
  confirmation: string,
  copy: AuthCopy,
): Record<string, string[]> {
  const errors: Record<string, string[]> = {}

  if (Array.from(password).length < 12) {
    errors.password = [copy.passwordTooShort]
  } else if (new TextEncoder().encode(password).length > 72) {
    errors.password = [copy.passwordTooLong]
  }

  if (password !== confirmation) {
    errors.password_confirmation = [copy.passwordMismatch]
  }

  return errors
}

export function authErrorMessage(failure: ApiFailure, copy: AuthCopy): string {
  switch (failure.code) {
    case 'CLIENT_VALIDATION':
    case 'VALIDATION_FAILED':
      return copy.validationError
    case 'NETWORK_ERROR':
      return copy.networkError
    case 'TOO_MANY_REQUESTS':
      return copy.rateLimit
    case 'CSRF_TOKEN_MISMATCH':
      return copy.csrfError
    case 'FORBIDDEN':
      return copy.accessDenied
    case 'UNAUTHENTICATED':
      return copy.unauthorized
    default:
      return copy.genericError
  }
}

export function authFieldError(
  failure: ApiFailure | null,
  field: string,
  copy: AuthCopy,
): string | undefined {
  const message = failure?.fieldErrors[field]?.[0]

  if (!message) return undefined

  if (failure?.code === 'CLIENT_VALIDATION') return message

  switch (field) {
    case 'email':
      return copy.invalidEmail
    case 'first_name':
    case 'last_name':
      return copy.invalidName
    case 'password':
      return copy.invalidPassword
    case 'password_confirmation':
      return copy.passwordMismatch
    default:
      return copy.validationError
  }
}

export function googleErrorMessage(status: string | null, copy: AuthCopy): string | null {
  switch (status) {
    case 'invalid_session':
    case 'invalid_state':
      return copy.googleSession
    case 'account_conflict':
      return copy.googleConflict
    case 'provider_error':
      return copy.googleError
    default:
      return null
  }
}
