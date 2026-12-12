import type { ApiSuccessResponse } from '../../types/api'

import { apiClient } from './client'

export interface HealthData {
  status: 'healthy'
  checks: {
    application: 'up'
    database: 'up'
  }
}

export async function getApiHealth(
  signal?: AbortSignal,
): Promise<HealthData> {
  const response = await apiClient.get<ApiSuccessResponse<HealthData>>(
    '/health',
    { signal },
  )

  return response.data.data
}
