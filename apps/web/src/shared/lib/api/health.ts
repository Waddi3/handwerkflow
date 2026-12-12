import { apiClient } from './client'

export interface HealthData {
  status: 'healthy'
  checks: {
    application: 'up'
    database: 'up'
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isHealthData(value: unknown): value is HealthData {
  if (!isRecord(value) || !isRecord(value.checks)) {
    return false
  }

  return (
    value.status === 'healthy' &&
    value.checks.application === 'up' &&
    value.checks.database === 'up'
  )
}

export async function getApiHealth(signal?: AbortSignal): Promise<HealthData> {
  const response = await apiClient.get<unknown>('/health', { signal })

  const payload = response.data

  if (!isRecord(payload) || payload.success !== true || !isHealthData(payload.data)) {
    throw new Error('Invalid API health response.')
  }

  return payload.data
}
