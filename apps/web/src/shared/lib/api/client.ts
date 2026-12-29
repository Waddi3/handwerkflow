import { sandbox, readVisit, forgetVisit } from '@/features/demo/visit'
import axios from 'axios'

import { env } from '@/shared/config/env'

export const apiClient = axios.create({
  baseURL: env.apiBaseUrl,

  timeout: 10000,

  withCredentials: true,
  withXSRFToken: true,

  xsrfCookieName: 'XSRF-TOKEN',
  xsrfHeaderName: 'X-XSRF-TOKEN',

  headers: {
    Accept: 'application/json',
  },
})

if (sandbox) {
  apiClient.interceptors.request.use((config) => {
    const visit = readVisit()
    if (visit && config.url !== '/public/demo' && config.url !== '/sanctum/csrf-cookie') {
      const url = new URL(apiClient.getUri(config), window.location.origin)
      if (url.origin !== window.location.origin || !url.pathname.startsWith('/api/v1/'))
        throw new Error('Invalid sandbox destination')
      config.headers.set('X-Demo-Visit', visit.token)
      config.headers.set('X-Demo-Role', visit.role)
    }
    return config
  })
  apiClient.interceptors.response.use(undefined, (error: unknown) => {
    if (axios.isAxiosError(error) && error.response?.status === 401 && readVisit()) {
      forgetVisit()
      window.location.replace('/')
    }
    return Promise.reject(error)
  })
}
