import type { AuthUser } from '@/features/auth/types/auth'
import type { CompanyProfileInput } from '@/features/companies/types/companies'
import { apiClient } from '@/shared/lib/api/client'
import { initializeCsrf } from '@/shared/lib/api/csrf'
import type { ApiSuccessResponse } from '@/shared/types/api'

import type {
  CompanySettingsProfile,
  PersonalProfileInput,
  PreferenceInput,
} from '../types/settings'
import { settingsRoutes } from './settingsRoutes'

function companyPath(template: string, companyId: string) {
  return template.replace('{company}', encodeURIComponent(companyId))
}

function companyProfile(value: unknown, companyId: string): CompanySettingsProfile {
  if (typeof value !== 'object' || value === null)
    throw new Error('Invalid company settings response.')
  const outer = value as Record<string, unknown>
  const data = (outer.company ?? outer) as Record<string, unknown>
  if (
    typeof data !== 'object' ||
    data === null ||
    data.id !== companyId ||
    ![
      'slug',
      'name',
      'email',
      'street',
      'house_number',
      'postal_code',
      'city',
      'country_code',
    ].every((field) => typeof data[field] === 'string') ||
    (data.phone !== null && typeof data.phone !== 'string')
  ) {
    throw new Error('Invalid company settings response.')
  }
  return data as unknown as CompanySettingsProfile
}

export const settingsApi = {
  async getCompany(companyId: string, signal?: AbortSignal): Promise<CompanySettingsProfile> {
    const response = await apiClient.get<ApiSuccessResponse<unknown>>(
      companyPath(settingsRoutes.companyRead, companyId),
      { signal },
    )
    return companyProfile(response.data.data, companyId)
  },
  async updateCompany(
    companyId: string,
    input: CompanyProfileInput,
  ): Promise<CompanySettingsProfile> {
    await initializeCsrf()
    const response = await apiClient.put<ApiSuccessResponse<unknown>>(
      companyPath(settingsRoutes.companyUpdate, companyId),
      input,
    )
    return companyProfile(response.data.data, companyId)
  },
  async updateProfile(input: PersonalProfileInput): Promise<AuthUser> {
    await initializeCsrf()
    const response = await apiClient.put<ApiSuccessResponse<AuthUser>>(
      settingsRoutes.profile,
      input,
    )
    return response.data.data
  },
  async updatePreferences(input: PreferenceInput): Promise<AuthUser> {
    await initializeCsrf()
    const response = await apiClient.put<ApiSuccessResponse<AuthUser>>(
      settingsRoutes.preferences,
      input,
    )
    return response.data.data
  },
}
