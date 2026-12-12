import { describe, expect, it, vi } from 'vitest'

import { apiClient } from './client'
import { getApiHealth } from './health'

const healthyData = {
  status: 'healthy',
  checks: {
    application: 'up',
    database: 'up',
  },
}

describe('getApiHealth', () => {
  it('returns validated health data', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: {
        success: true,
        message: null,
        data: healthyData,
      },
    })

    await expect(getApiHealth()).resolves.toEqual(healthyData)
  })

  it('passes the abort signal to the API client', async () => {
    const controller = new AbortController()

    const request = vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: {
        success: true,
        message: null,
        data: healthyData,
      },
    })

    await getApiHealth(controller.signal)

    expect(request).toHaveBeenCalledWith('/health', {
      signal: controller.signal,
    })
  })

  it('propagates API connection errors', async () => {
    vi.spyOn(apiClient, 'get').mockRejectedValue(new Error('Network error'))

    await expect(getApiHealth()).rejects.toThrow('Network error')
  })

  it.each([
    ['null response', null],
    ['HTML response', '<html>Unexpected response</html>'],
    ['empty response', {}],
    ['failed response', { success: false, data: healthyData }],
    ['missing health data', { success: true }],
    ['invalid health data', { success: true, data: {} }],
    [
      'unhealthy database',
      {
        success: true,
        data: {
          status: 'healthy',
          checks: {
            application: 'up',
            database: 'down',
          },
        },
      },
    ],
  ])('rejects an invalid response: %s', async (_description, payload) => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: payload,
    })

    await expect(getApiHealth()).rejects.toThrow('Invalid API health response.')
  })
})
