import { describe, expect, it, vi } from 'vitest'

import { apiClient } from './client'
import { initializeCsrf } from './csrf'

describe('CSRF initialization', () => {
  it('requests the Sanctum CSRF cookie endpoint', async () => {
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue({
      status: 204,
    })

    await initializeCsrf()

    expect(get).toHaveBeenCalledOnce()

    expect(get).toHaveBeenCalledWith('/sanctum/csrf-cookie', {
      baseURL: '/',
    })
  })

  it('propagates CSRF initialization failures', async () => {
    const error = new Error('CSRF initialization failed')

    vi.spyOn(apiClient, 'get').mockRejectedValue(error)

    await expect(initializeCsrf()).rejects.toThrow('CSRF initialization failed')
  })
})
