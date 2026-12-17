import { apiClient } from '@/shared/lib/api/client'
import type { ApiSuccessResponse } from '@/shared/types/api'

import type { DashboardScope, PlatformDashboard, WorkspaceDashboard } from '../types/dashboard'

export const dashboardApi = {
  async platform(signal?: AbortSignal): Promise<PlatformDashboard> {
    const response = await apiClient.get<ApiSuccessResponse<PlatformDashboard>>(
      '/platform/dashboard',
      signal ? { signal } : {},
    )
    return response.data.data
  },
  async workspace(
    companyId: string,
    scope: DashboardScope,
    signal?: AbortSignal,
  ): Promise<WorkspaceDashboard> {
    const response = await apiClient.get<ApiSuccessResponse<WorkspaceDashboard>>(
      `/companies/${encodeURIComponent(companyId)}/dashboard`,
      { params: { scope }, ...(signal ? { signal } : {}) },
    )
    return response.data.data
  },
}
