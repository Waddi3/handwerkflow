import { apiClient } from '@/shared/lib/api/client'
import { initializeCsrf } from '@/shared/lib/api/csrf'
import type { ApiSuccessResponse } from '@/shared/types/api'
import type { AttachmentCategory, AttachmentListing } from '../types/attachments'

function collection(companyId: string, reportId: string) {
  return `/companies/${encodeURIComponent(companyId)}/work-reports/${encodeURIComponent(reportId)}/attachments`
}

function record(companyId: string, reportId: string, attachmentId: string) {
  return `${collection(companyId, reportId)}/${encodeURIComponent(attachmentId)}`
}

export const attachmentApi = {
  async list(
    companyId: string,
    reportId: string,
    signal?: AbortSignal,
  ): Promise<AttachmentListing> {
    const response = await apiClient.get<ApiSuccessResponse<AttachmentListing>>(
      collection(companyId, reportId),
      signal ? { signal } : {},
    )
    return response.data.data
  },
  async upload(
    companyId: string,
    reportId: string,
    file: File,
    category: AttachmentCategory,
    version: number,
  ): Promise<AttachmentListing> {
    await initializeCsrf()
    const body = new FormData()
    body.append('file', file)
    body.append('category', category)
    body.append('version', String(version))
    const response = await apiClient.post<ApiSuccessResponse<AttachmentListing>>(
      collection(companyId, reportId),
      body,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    )
    return response.data.data
  },
  async remove(
    companyId: string,
    reportId: string,
    attachmentId: string,
    version: number,
  ): Promise<AttachmentListing> {
    await initializeCsrf()
    const response = await apiClient.delete<ApiSuccessResponse<AttachmentListing>>(
      record(companyId, reportId, attachmentId),
      { data: { version } },
    )
    return response.data.data
  },
  async download(companyId: string, reportId: string, attachmentId: string): Promise<Blob> {
    const response = await apiClient.get<Blob>(
      `${record(companyId, reportId, attachmentId)}/download`,
      { responseType: 'blob' },
    )
    return response.data
  },
}
