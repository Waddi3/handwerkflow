import { apiClient } from './client'

export async function initializeCsrf(timeout?: number): Promise<void> {
  await apiClient.get('/sanctum/csrf-cookie', {
    baseURL: '/',
    ...(timeout === undefined ? {} : { timeout }),
  })
}
