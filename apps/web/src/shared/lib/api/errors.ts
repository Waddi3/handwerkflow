import { isAxiosError } from 'axios'

export interface ApiFailure {
  status: number | null
  code: string
  message: string
  fieldErrors: Record<string, string[]>
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function getDefaultCode(status: number): string {
  switch (status) {
    case 400:
      return 'BAD_REQUEST'
    case 401:
      return 'UNAUTHENTICATED'
    case 403:
      return 'FORBIDDEN'
    case 404:
      return 'RESOURCE_NOT_FOUND'
    case 409:
      return 'RESOURCE_CONFLICT'
    case 419:
      return 'CSRF_TOKEN_MISMATCH'
    case 422:
      return 'VALIDATION_FAILED'
    case 429:
      return 'TOO_MANY_REQUESTS'
    case 500:
      return 'INTERNAL_SERVER_ERROR'
    case 503:
      return 'SERVICE_UNAVAILABLE'
    default:
      return 'HTTP_ERROR'
  }
}

function getFieldErrors(value: unknown): Record<string, string[]> {
  if (!isRecord(value)) {
    return {}
  }

  return Object.fromEntries(
    Object.entries(value).filter((entry): entry is [string, string[]] => {
      const messages = entry[1]

      return Array.isArray(messages) && messages.every((message) => typeof message === 'string')
    }),
  )
}

export function getApiError(error: unknown): ApiFailure {
  if (!isAxiosError(error)) {
    return {
      status: null,
      code: 'UNEXPECTED_ERROR',
      message: 'An unexpected error occurred.',
      fieldErrors: {},
    }
  }

  if (!error.response) {
    return {
      status: null,
      code: 'NETWORK_ERROR',
      message: 'Unable to reach the server.',
      fieldErrors: {},
    }
  }

  const status = error.response.status
  const data: unknown = error.response.data

  const body = isRecord(data) ? data : {}

  return {
    status,
    code: typeof body.code === 'string' ? body.code : getDefaultCode(status),
    message:
      typeof body.message === 'string' ? body.message : 'The request could not be completed.',
    fieldErrors: getFieldErrors(body.errors),
  }
}
