import { createContext } from 'react'

import type { ApiFailure } from '@/shared/lib/api/errors'

import type { AuthUser, LoginInput, RegisterInput } from '../types/auth'

export type AuthSession =
  | { status: 'loading'; user: null }
  | { status: 'guest'; user: null }
  | { status: 'authenticated'; user: AuthUser }
  | { status: 'unavailable'; user: null; error: ApiFailure }

export interface AuthContextValue {
  session: AuthSession

  login(input: LoginInput): Promise<AuthUser>

  register(input: RegisterInput): Promise<AuthUser>

  logout(): Promise<void>

  refresh(): Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)
