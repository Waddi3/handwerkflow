export type AttachmentCategory = 'before' | 'after' | 'document' | 'other'

export interface WorkReportAttachment {
  id: string
  category: AttachmentCategory
  name: string
  mime_type: string
  size_bytes: number
  added_version: number
  created_at: string | null
}

export interface AttachmentListing {
  items: WorkReportAttachment[]
  report_version: number
  editable: boolean
  max_files: number
  max_file_bytes: number
}
