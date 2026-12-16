import type { Workspace } from '@/features/companies/types/companies'

export const requestStatuses = [
  'new',
  'under_review',
  'accepted',
  'in_progress',
  'on_hold',
  'resolved',
  'closed',
  'rejected',
  'cancelled',
] as const
export type RequestStatus = (typeof requestStatuses)[number]
export type RequestSource = 'internal' | 'public'
export type RequestAction =
  'review' | 'accept' | 'reject' | 'hold' | 'resume' | 'cancel' | 'resolve' | 'close'

export interface RequestInput {
  subject: string
  description: string
  customer_id: string
  customer_address_id: string
}

export interface ContactSnapshot {
  contact_name: string
  email: string | null
  phone: string | null
  street: string
  house_number: string | null
  postal_code: string
  city: string
  country_code: string
}

export interface RequestSummary extends ContactSnapshot {
  id: string
  reference: string
  source: RequestSource
  status: RequestStatus
  held_from_status: RequestStatus | null
  subject: string
  description: string
  customer_id: string | null
  customer_address_id: string | null
  created_at: string | null
  updated_at: string | null
  editable: boolean
  available_actions: RequestAction[]
}

export interface StatusEvent {
  action: 'create' | 'start_work' | RequestAction
  from_status: RequestStatus | null
  to_status: RequestStatus
  reason: string | null
  actor_id: string | null
  expected_resume_date: string | null
  created_at: string | null
}

export interface RequestDetails extends RequestSummary {
  history: StatusEvent[]
}

export interface RequestFilters {
  search: string
  status: RequestStatus | ''
  source: RequestSource | ''
}

export interface TransitionInput {
  reason: string | null
  expected_resume_date?: string | null
}

export interface PublicRequestInput extends ContactSnapshot {
  email: string
  house_number: string
  subject: string
  description: string
  submission_key: string
}

export interface PublicCompany {
  name: string
  slug: string
  email: string
  phone: string | null
}

export interface PublicReceipt {
  reference: string
  tracking_path: string
}

export interface PublicTracking {
  reference: string
  company_name: string
  company_email: string
  company_phone: string | null
  status: RequestStatus
  created_at: string | null
  timeline: { status: RequestStatus; created_at: string | null }[]
  appointments?: {
    status: 'scheduled' | 'cancelled'
    starts_at: string
    ends_at: string
    timezone: string
  }[]
}

export function canManageRequests(workspace: Workspace): boolean {
  return workspace.roles.includes('company_admin') || workspace.roles.includes('dispatcher')
}

export function requestsPath(companyId: string): string {
  return `/app/workspaces/${encodeURIComponent(companyId)}/service-requests`
}

export function requestPath(companyId: string, requestId: string): string {
  return `${requestsPath(companyId)}/${encodeURIComponent(requestId)}`
}

export function publicRequestPath(slug: string): string {
  return `/request/${encodeURIComponent(slug)}`
}
