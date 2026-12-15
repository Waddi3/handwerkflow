import { describe, expect, it } from 'vitest'

import { getApiError } from './errors'

describe('getApiError', () => {
  it('extracts API validation errors', () => {
    const error = {
      isAxiosError: true,
      response: {
        status: 422,
        data: {
          success: false,
          message: 'The given data was invalid.',
          code: 'VALIDATION_FAILED',
          errors: {
            email: ['The email has already been taken.'],
          },
        },
      },
    }

    expect(getApiError(error)).toEqual({
      status: 422,
      code: 'VALIDATION_FAILED',
      message: 'The given data was invalid.',
      fieldErrors: {
        email: ['The email has already been taken.'],
      },
    })
  })

  it('handles unauthenticated responses without an API error code', () => {
    expect(
      getApiError({
        isAxiosError: true,
        response: {
          status: 401,
          data: {},
        },
      }).code,
    ).toBe('UNAUTHENTICATED')
  })

  it('handles network failures', () => {
    expect(
      getApiError({
        isAxiosError: true,
        message: 'Network Error',
      }).code,
    ).toBe('NETWORK_ERROR')
  })

  it('handles unexpected errors', () => {
    expect(getApiError(new Error('Unexpected')).code).toBe('UNEXPECTED_ERROR')
  })

  it('handles malformed response bodies', () => {
    expect(
      getApiError({
        isAxiosError: true,
        response: {
          status: 503,
          data: '<html>Unavailable</html>',
        },
      }),
    ).toEqual({
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'The request could not be completed.',
      fieldErrors: {},
    })
  })
})
