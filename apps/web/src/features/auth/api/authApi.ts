import { apiClient } from '@/shared/lib/api/client'
import { initializeCsrf } from '@/shared/lib/api/csrf'
import type { ApiSuccessResponse } from '@/shared/types/api'

import type {
  AuthUser,
  ForgotPasswordInput,
  GoogleLinkData,
  GoogleLinkInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
} from '../types/auth'

export const authApi = {
  async getCurrentUser(signal?: AbortSignal): Promise<AuthUser> {
    const response = await apiClient.get<ApiSuccessResponse<AuthUser>>(
      '/auth/me',
      signal ? { signal } : undefined,
    )

    return response.data.data
  },

  async register(input: RegisterInput): Promise<AuthUser> {
    await initializeCsrf()

    const response = await apiClient.post<ApiSuccessResponse<AuthUser>>('/auth/register', input)

    return response.data.data
  },

  async login(input: LoginInput): Promise<AuthUser> {
    await initializeCsrf()

    const response = await apiClient.post<ApiSuccessResponse<AuthUser>>('/auth/login', input)

    return response.data.data
  },

  async logout(): Promise<void> {
    await initializeCsrf()

    await apiClient.post('/auth/logout')
  },

  async forgotPassword(input: ForgotPasswordInput): Promise<void> {
    await initializeCsrf()

    await apiClient.post<ApiSuccessResponse<null>>('/auth/forgot-password', input)
  },

  async resetPassword(input: ResetPasswordInput): Promise<void> {
    await initializeCsrf()

    await apiClient.post<ApiSuccessResponse<null>>('/auth/reset-password', input)
  },

  async resendVerification(): Promise<void> {
    await initializeCsrf()

    await apiClient.post<ApiSuccessResponse<null>>('/auth/email/verification-notification')
  },

  async startGoogleLink(input: GoogleLinkInput): Promise<GoogleLinkData> {
    await initializeCsrf()

    const response = await apiClient.post<ApiSuccessResponse<GoogleLinkData>>(
      '/auth/google/link',
      input,
      {
        baseURL: '/',
      },
    )

    return response.data.data
  },
}
