import { describe, expect, it } from 'vitest'

import { deAuth } from '@/i18n/locales/de/auth'
import { enAuth } from '@/i18n/locales/en/auth'

import { authErrorMessage, googleErrorMessage, validateNewPassword } from './authForm'

describe('authentication form helpers', () => {
  it('rejects short passwords using the selected language', () => {
    expect(validateNewPassword('short', 'short', deAuth)).toEqual({
      password: [deAuth.passwordTooShort],
    })
  })

  it('checks the bcrypt byte limit for multi-byte passwords', () => {
    const password = 'ä'.repeat(37)

    expect(validateNewPassword(password, password, enAuth)).toEqual({
      password: [enAuth.passwordTooLong],
    })
  })

  it('rejects different password confirmations', () => {
    expect(validateNewPassword('valid-password-123', 'different-password', enAuth)).toEqual({
      password_confirmation: [enAuth.passwordMismatch],
    })
  })

  it('accepts a valid password and confirmation', () => {
    expect(validateNewPassword('valid-password-123', 'valid-password-123', deAuth)).toEqual({})
  })

  it('localizes a rate-limit error instead of presenting the backend message', () => {
    expect(
      authErrorMessage(
        {
          status: 429,
          code: 'TOO_MANY_REQUESTS',
          message: 'Too many requests.',
          fieldErrors: {},
        },
        deAuth,
      ),
    ).toBe(deAuth.rateLimit)
  })

  it('does not present arbitrary Google callback query text', () => {
    expect(googleErrorMessage('account_conflict', enAuth)).toBe(enAuth.googleConflict)
    expect(googleErrorMessage('arbitrary text', enAuth)).toBeNull()
  })
})
