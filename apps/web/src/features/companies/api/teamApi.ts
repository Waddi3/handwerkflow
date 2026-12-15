import { apiClient } from '@/shared/lib/api/client'
import { initializeCsrf } from '@/shared/lib/api/csrf'
import type { ApiSuccessResponse } from '@/shared/types/api'

import type { CompanyRole, Page } from '../types/companies'
import type { CompanyMember, MemberFilters } from '../types/team'

function membersPath(companyId: string): string {
  return `/companies/${encodeURIComponent(companyId)}/members`
}

function memberPath(companyId: string, membershipId: string): string {
  return `${membersPath(companyId)}/${encodeURIComponent(membershipId)}`
}

export const teamApi = {
  async listMembers(
    companyId: string,
    filters: MemberFilters,
    page: number,
    signal?: AbortSignal,
  ): Promise<Page<CompanyMember>> {
    const search = filters.search.trim()
    const result = await apiClient.get<ApiSuccessResponse<Page<CompanyMember>>>(
      membersPath(companyId),
      {
        params: {
          page,
          ...(search ? { search } : {}),
          ...(filters.status ? { status: filters.status } : {}),
          ...(filters.role ? { role: filters.role } : {}),
        },
        ...(signal ? { signal } : {}),
      },
    )
    return result.data.data
  },
  async getMember(
    companyId: string,
    membershipId: string,
    signal?: AbortSignal,
  ): Promise<CompanyMember> {
    const result = await apiClient.get<ApiSuccessResponse<CompanyMember>>(
      memberPath(companyId, membershipId),
      {
        ...(signal ? { signal } : {}),
      },
    )
    return result.data.data
  },
  async updateRoles(
    companyId: string,
    membershipId: string,
    roles: CompanyRole[],
  ): Promise<CompanyMember> {
    await initializeCsrf()
    const result = await apiClient.put<ApiSuccessResponse<CompanyMember>>(
      `${memberPath(companyId, membershipId)}/roles`,
      { roles },
    )
    return result.data.data
  },
  async deactivate(companyId: string, membershipId: string): Promise<CompanyMember> {
    await initializeCsrf()
    const result = await apiClient.post<ApiSuccessResponse<CompanyMember>>(
      `${memberPath(companyId, membershipId)}/deactivate`,
    )
    return result.data.data
  },
  async reactivate(companyId: string, membershipId: string): Promise<CompanyMember> {
    await initializeCsrf()
    const result = await apiClient.post<ApiSuccessResponse<CompanyMember>>(
      `${memberPath(companyId, membershipId)}/reactivate`,
    )
    return result.data.data
  },
}
