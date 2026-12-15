import { AxiosHeaders } from 'axios'
import type { AxiosResponse } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { apiClient } from '@/shared/lib/api/client'
import { initializeCsrf } from '@/shared/lib/api/csrf'

import type { AuthUser } from '../types/auth'

import { authApi } from './authApi'

vi.mock('@/shared/lib/api/client', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
  },
}))

vi.mock('@/shared/lib/api/csrf', () => ({
  initializeCsrf: vi.fn(),
}))

const user: AuthUser = {
  id: '01ARZ3NDEKTSV4RRFFQ69G5FAV',
  first_name: 'Max',
  last_name: 'Mustermann',
  full_name: 'Max Mustermann',
  email: 'max@example.com',
  email_verified: true,
  is_super_admin: false,
  has_password: true,
  google_linked: false,
}

function response<T>(data: T, status = 200): AxiosResponse<T> {
  return {
    data,
    status,
    statusText: 'OK',
    headers: {},
    config: {
      headers: new AxiosHeaders(),
    },
  }
}

const credentials = {
  email: user.email,
  password: 'secure-password-123',
}

beforeEach(() => {
  vi.mocked(apiClient.get).mockReset()
  vi.mocked(apiClient.post).mockReset()
  vi.mocked(initializeCsrf).mockReset().mockResolvedValue(undefined)
})

describe('authApi', () => {
  it('retrieves the current user', async () => {
    vi.mocked(apiClient.get).mockResolvedValue(
      response({
        success: true,
        message: null,
        data: user,
      }),
    )

    const controller = new AbortController()

    await expect(authApi.getCurrentUser(controller.signal)).resolves.toEqual(user)

    expect(apiClient.get).toHaveBeenCalledWith('/auth/me', {
      signal: controller.signal,
    })
  })

  it('initializes CSRF before login', async () => {
    vi.mocked(apiClient.post).mockResolvedValue(
      response({
        success: true,
        message: null,
        data: user,
      }),
    )

    await expect(authApi.login(credentials)).resolves.toEqual(user)

    expect(initializeCsrf).toHaveBeenCalledOnce()
    expect(apiClient.post).toHaveBeenCalledWith('/auth/login', credentials)
  })

  it('registers a new user', async () => {
    const input = {
      ...credentials,
      first_name: user.first_name,
      last_name: user.last_name,
      password_confirmation: credentials.password,
    }

    vi.mocked(apiClient.post).mockResolvedValue(
      response(
        {
          success: true,
          message: null,
          data: user,
        },
        201,
      ),
    )

    await expect(authApi.register(input)).resolves.toEqual(user)

    expect(initializeCsrf).toHaveBeenCalledOnce()
    expect(apiClient.post).toHaveBeenCalledWith('/auth/register', input)
  })

  it('does not send credentials when CSRF initialization fails', async () => {
    vi.mocked(initializeCsrf).mockRejectedValue(new Error('CSRF failed'))

    await expect(authApi.login(credentials)).rejects.toThrow('CSRF failed')

    expect(apiClient.post).not.toHaveBeenCalled()
  })

  it('logs out the current session', async () => {
    vi.mocked(apiClient.post).mockResolvedValue(response(undefined, 204))

    await authApi.logout()

    expect(initializeCsrf).toHaveBeenCalledOnce()
    expect(apiClient.post).toHaveBeenCalledWith('/auth/logout')
  })

  it('requests a password reset email', async () => {
    const input = { email: user.email }

    await authApi.forgotPassword(input)

    expect(initializeCsrf).toHaveBeenCalledOnce()
    expect(apiClient.post).toHaveBeenCalledWith('/auth/forgot-password', input)
  })

  it('resets a password', async () => {
    const input = {
      email: user.email,
      token: 'test-reset-token',
      password: credentials.password,
      password_confirmation: credentials.password,
    }

    await authApi.resetPassword(input)

    expect(initializeCsrf).toHaveBeenCalledOnce()
    expect(apiClient.post).toHaveBeenCalledWith('/auth/reset-password', input)
  })

  it('resends email verification', async () => {
    await authApi.resendVerification()

    expect(initializeCsrf).toHaveBeenCalledOnce()
    expect(apiClient.post).toHaveBeenCalledWith('/auth/email/verification-notification')
  })

  it('starts Google linking outside the versioned API', async () => {
    const data = {
      redirect_url: 'https://accounts.google.com/test',
    }

    vi.mocked(apiClient.post).mockResolvedValue(
      response({
        success: true,
        message: null,
        data,
      }),
    )

    const input = {
      password: credentials.password,
    }

    await expect(authApi.startGoogleLink(input)).resolves.toEqual(data)

    expect(initializeCsrf).toHaveBeenCalledOnce()

    expect(apiClient.post).toHaveBeenCalledWith('/auth/google/link', input, {
      baseURL: '/',
    })
  })
})
