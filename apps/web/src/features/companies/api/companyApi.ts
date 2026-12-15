import { apiClient } from '@/shared/lib/api/client'
import { initializeCsrf } from '@/shared/lib/api/csrf'
import type { ApiSuccessResponse } from '@/shared/types/api'

import type {
  Company,
  CompanyInvitation,
  CompanyProfileInput,
  CreateCompanyInput,
  InvitationInput,
  InvitationScope,
  Page,
  Workspace,
} from '../types/companies'

const id = encodeURIComponent

function invitationPath(scope: InvitationScope, companyId: string): string {
  const prefix = scope === 'platform' ? '/platform/companies' : '/companies'
  return `${prefix}/${id(companyId)}/invitations`
}

async function get<T>(path: string, signal?: AbortSignal, page?: number): Promise<T> {
  const response = await apiClient.get<ApiSuccessResponse<T>>(path, {
    ...(signal ? { signal } : {}),
    ...(page !== undefined ? { params: { page } } : {}),
  })
  return response.data.data
}

async function post<T>(path: string, data?: object): Promise<T> {
  await initializeCsrf()
  const response = await apiClient.post<ApiSuccessResponse<T>>(path, data)
  return response.data.data
}

export const companyApi = {
  listCompanies(page: number, signal?: AbortSignal) {
    return get<Page<Company>>('/platform/companies', signal, page)
  },
  getCompany(companyId: string, signal?: AbortSignal) {
    return get<Company>(`/platform/companies/${id(companyId)}`, signal)
  },
  createCompany(input: CreateCompanyInput) {
    return post<{ company: Company; invitation: CompanyInvitation }>('/platform/companies', input)
  },
  async updateCompany(companyId: string, input: CompanyProfileInput) {
    await initializeCsrf()
    const response = await apiClient.put<ApiSuccessResponse<Company>>(
      `/platform/companies/${id(companyId)}`,
      input,
    )
    return response.data.data
  },
  suspendCompany(companyId: string, reason: string) {
    return post<Company>(`/platform/companies/${id(companyId)}/suspend`, { reason })
  },
  reactivateCompany(companyId: string) {
    return post<Company>(`/platform/companies/${id(companyId)}/reactivate`)
  },
  listInvitations(scope: InvitationScope, companyId: string, page: number, signal?: AbortSignal) {
    return get<Page<CompanyInvitation>>(invitationPath(scope, companyId), signal, page)
  },
  invite(scope: InvitationScope, companyId: string, input: InvitationInput) {
    return post<CompanyInvitation>(invitationPath(scope, companyId), input)
  },
  resend(scope: InvitationScope, companyId: string, invitationId: string) {
    return post<CompanyInvitation>(`${invitationPath(scope, companyId)}/${id(invitationId)}/resend`)
  },
  revoke(scope: InvitationScope, companyId: string, invitationId: string) {
    return post<CompanyInvitation>(`${invitationPath(scope, companyId)}/${id(invitationId)}/revoke`)
  },
  listWorkspaces(page: number, signal?: AbortSignal) {
    return get<Page<Workspace>>('/workspaces', signal, page)
  },
  getWorkspace(companyId: string, signal?: AbortSignal) {
    return get<Workspace>(`/workspaces/${id(companyId)}`, signal)
  },
  acceptInvitation(token: string) {
    return post<Workspace>('/invitations/accept', { token })
  },
}
