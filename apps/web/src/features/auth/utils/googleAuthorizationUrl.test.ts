import { describe, expect, it } from 'vitest'

import { googleAuthorizationUrl } from './googleAuthorizationUrl'

describe('Google authorization redirect', () => {
  it.each(['/o/oauth2/auth', '/o/oauth2/v2/auth'])('allows Google OAuth path %s', (path) => {
    const url = `https://accounts.google.com${path}?client_id=development&state=example`
    expect(googleAuthorizationUrl(url)).toBe(url)
  })

  it.each([
    'http://accounts.google.com/o/oauth2/auth',
    'https://accounts.google.com.example.org/o/oauth2/auth',
    'https://example.org/o/oauth2/auth',
    'https://user@accounts.google.com/o/oauth2/auth',
    'https://accounts.google.com/other',
    '/auth/google/redirect',
    'javascript:alert(1)',
  ])('rejects an untrusted URL: %s', (url) => {
    expect(() => googleAuthorizationUrl(url)).toThrow()
  })
})
