import { describe, expect, it } from 'vitest'

import { env } from '@/shared/config/env'

import { apiClient } from './client'

describe('API client configuration', () => {
  it('uses the configured API base URL', () => {
    expect(apiClient.defaults.baseURL).toBe(env.apiBaseUrl)
  })

  it('uses the configured request timeout', () => {
    expect(apiClient.defaults.timeout).toBe(10000)
  })

  it('enables credentials', () => {
    expect(apiClient.defaults.withCredentials).toBe(true)
  })

  it('enables XSRF token handling', () => {
    expect(apiClient.defaults.withXSRFToken).toBe(true)
  })

  it('uses the Laravel XSRF cookie name', () => {
    expect(apiClient.defaults.xsrfCookieName).toBe('XSRF-TOKEN')
  })

  it('uses the Laravel XSRF header name', () => {
    expect(apiClient.defaults.xsrfHeaderName).toBe('X-XSRF-TOKEN')
  })

  it('requests JSON responses', () => {
    expect(apiClient.defaults.headers.Accept).toBe('application/json')
  })
})
