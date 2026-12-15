import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { authApi } from '../api/authApi'
import { useAuth } from '../hooks/useAuth'
import type { AuthUser } from '../types/auth'

import { AuthProvider } from './AuthProvider'

vi.mock('../api/authApi', () => ({
  authApi: {
    getCurrentUser: vi.fn(),
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
  },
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

const unauthorized = {
  isAxiosError: true,
  response: {
    status: 401,
    data: {},
  },
}

beforeEach(() => {
  vi.mocked(authApi.getCurrentUser).mockReset()
  vi.mocked(authApi.login).mockReset()
  vi.mocked(authApi.register).mockReset()
  vi.mocked(authApi.logout).mockReset()
})

describe('AuthProvider', () => {
  it('restores an existing authenticated session', async () => {
    vi.mocked(authApi.getCurrentUser).mockResolvedValue(user)

    const { result } = renderHook(() => useAuth(), {
      wrapper: AuthProvider,
    })

    await waitFor(() => {
      expect(result.current.session).toEqual({
        status: 'authenticated',
        user,
      })
    })
  })

  it('recognizes unauthenticated visitors as guests', async () => {
    vi.mocked(authApi.getCurrentUser).mockRejectedValue(unauthorized)

    const { result } = renderHook(() => useAuth(), {
      wrapper: AuthProvider,
    })

    await waitFor(() => {
      expect(result.current.session.status).toBe('guest')
    })
  })

  it('distinguishes backend failures from guest sessions', async () => {
    vi.mocked(authApi.getCurrentUser).mockRejectedValue({
      isAxiosError: true,
      response: {
        status: 503,
        data: {},
      },
    })

    const { result } = renderHook(() => useAuth(), {
      wrapper: AuthProvider,
    })

    await waitFor(() => {
      expect(result.current.session.status).toBe('unavailable')
    })
  })

  it('updates authentication state after login', async () => {
    vi.mocked(authApi.getCurrentUser).mockRejectedValue(unauthorized)
    vi.mocked(authApi.login).mockResolvedValue(user)

    const { result } = renderHook(() => useAuth(), {
      wrapper: AuthProvider,
    })

    await waitFor(() => {
      expect(result.current.session.status).toBe('guest')
    })

    await act(async () => {
      await result.current.login({
        email: user.email,
        password: 'secure-password-123',
      })
    })

    expect(result.current.session).toEqual({
      status: 'authenticated',
      user,
    })
  })

  it('updates authentication state after registration', async () => {
    vi.mocked(authApi.getCurrentUser).mockRejectedValue(unauthorized)
    vi.mocked(authApi.register).mockResolvedValue(user)

    const { result } = renderHook(() => useAuth(), {
      wrapper: AuthProvider,
    })

    await waitFor(() => {
      expect(result.current.session.status).toBe('guest')
    })

    await act(async () => {
      await result.current.register({
        first_name: user.first_name,
        last_name: user.last_name,
        email: user.email,
        password: 'secure-password-123',
        password_confirmation: 'secure-password-123',
      })
    })

    expect(result.current.session.status).toBe('authenticated')
  })

  it('clears authentication state after logout', async () => {
    vi.mocked(authApi.getCurrentUser).mockResolvedValue(user)
    vi.mocked(authApi.logout).mockResolvedValue(undefined)

    const { result } = renderHook(() => useAuth(), {
      wrapper: AuthProvider,
    })

    await waitFor(() => {
      expect(result.current.session.status).toBe('authenticated')
    })

    await act(async () => {
      await result.current.logout()
    })

    expect(result.current.session).toEqual({
      status: 'guest',
      user: null,
    })
  })

  it('does not report logout success when the server is unreachable', async () => {
    vi.mocked(authApi.getCurrentUser).mockResolvedValue(user)

    const failure = {
      isAxiosError: true,
      message: 'Network Error',
    }

    vi.mocked(authApi.logout).mockRejectedValue(failure)

    const { result } = renderHook(() => useAuth(), {
      wrapper: AuthProvider,
    })

    await waitFor(() => {
      expect(result.current.session.status).toBe('authenticated')
    })

    await act(async () => {
      await expect(result.current.logout()).rejects.toEqual(failure)
    })

    expect(result.current.session.status).toBe('authenticated')
  })

  it('handles logout when the server session has already expired', async () => {
    vi.mocked(authApi.getCurrentUser).mockResolvedValue(user)
    vi.mocked(authApi.logout).mockRejectedValue(unauthorized)

    const { result } = renderHook(() => useAuth(), {
      wrapper: AuthProvider,
    })

    await waitFor(() => {
      expect(result.current.session.status).toBe('authenticated')
    })

    await act(async () => {
      await result.current.logout()
    })

    expect(result.current.session.status).toBe('guest')
  })
})
