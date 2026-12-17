import { apiClient } from '@/shared/lib/api/client'
import { initializeCsrf } from '@/shared/lib/api/csrf'
import type { ApiSuccessResponse } from '@/shared/types/api'

import type {
  NotificationCount,
  NotificationFilter,
  NotificationPage,
} from '../types/notifications'

function path(companyId: string): string {
  return `/companies/${encodeURIComponent(companyId)}/notifications`
}

export const notificationApi = {
  async list(
    companyId: string,
    status: NotificationFilter,
    page: number,
    signal?: AbortSignal,
  ): Promise<NotificationPage> {
    const response = await apiClient.get<ApiSuccessResponse<NotificationPage>>(path(companyId), {
      params: { status, page },
      ...(signal ? { signal } : {}),
    })
    return response.data.data
  },
  async unreadCount(companyId: string, signal?: AbortSignal): Promise<NotificationCount> {
    const response = await apiClient.get<ApiSuccessResponse<NotificationCount>>(
      `${path(companyId)}/unread-count`,
      signal ? { signal } : {},
    )
    return response.data.data
  },
  async read(companyId: string, notificationId: string): Promise<NotificationCount> {
    await initializeCsrf()
    const response = await apiClient.post<ApiSuccessResponse<NotificationCount>>(
      `${path(companyId)}/${encodeURIComponent(notificationId)}/read`,
    )
    return response.data.data
  },
  async readAll(companyId: string): Promise<NotificationCount> {
    await initializeCsrf()
    const response = await apiClient.post<ApiSuccessResponse<NotificationCount>>(
      `${path(companyId)}/read-all`,
    )
    return response.data.data
  },
}
