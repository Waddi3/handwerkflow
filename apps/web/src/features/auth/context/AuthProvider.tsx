import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { PropsWithChildren } from 'react'

import { getApiError } from '@/shared/lib/api/errors'

import { authApi } from '../api/authApi'
import type { AuthUser, LoginInput, RegisterInput } from '../types/auth'

import { AuthContext } from './AuthContext'
import type { AuthSession } from './AuthContext'

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<AuthSession>({
    status: 'loading',
    user: null,
  })

  const requestId = useRef(0)
  const mutationInProgress = useRef(false)

  const refresh = useCallback(async (signal?: AbortSignal): Promise<void> => {
    if (mutationInProgress.current) {
      return
    }

    const currentRequest = ++requestId.current

    try {
      const user = await authApi.getCurrentUser(signal)

      if (signal?.aborted || currentRequest !== requestId.current) {
        return
      }

      setSession({
        status: 'authenticated',
        user,
      })
    } catch (error) {
      if (signal?.aborted || currentRequest !== requestId.current) {
        return
      }

      const failure = getApiError(error)

      if (failure.status === 401) {
        setSession({
          status: 'guest',
          user: null,
        })

        return
      }

      setSession({
        status: 'unavailable',
        user: null,
        error: failure,
      })
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()

    void Promise.resolve().then(async () => {
      if (!controller.signal.aborted) {
        await refresh(controller.signal)
      }
    })

    return () => {
      controller.abort()
    }
  }, [refresh])

  const authenticate = useCallback(async (action: () => Promise<AuthUser>): Promise<AuthUser> => {
    if (mutationInProgress.current) {
      throw new Error('An authentication request is already in progress.')
    }

    mutationInProgress.current = true

    const currentRequest = ++requestId.current

    try {
      const user = await action()

      if (currentRequest === requestId.current) {
        setSession({
          status: 'authenticated',
          user,
        })
      }

      return user
    } finally {
      mutationInProgress.current = false
    }
  }, [])

  const login = useCallback(
    (input: LoginInput) => authenticate(() => authApi.login(input)),
    [authenticate],
  )

  const register = useCallback(
    (input: RegisterInput) => authenticate(() => authApi.register(input)),
    [authenticate],
  )

  const logout = useCallback(async (): Promise<void> => {
    if (mutationInProgress.current) {
      throw new Error('An authentication request is already in progress.')
    }

    mutationInProgress.current = true

    const currentRequest = ++requestId.current

    try {
      try {
        await authApi.logout()
      } catch (error) {
        if (getApiError(error).status !== 401) {
          throw error
        }
      }

      if (currentRequest === requestId.current) {
        setSession({
          status: 'guest',
          user: null,
        })
      }
    } finally {
      mutationInProgress.current = false
    }
  }, [])

  const value = useMemo(
    () => ({
      session,
      login,
      register,
      logout,
      refresh,
    }),
    [session, login, register, logout, refresh],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
