export type CompanyRole = 'company_admin' | 'dispatcher' | 'technician'
export type CompanyStatus = 'active' | 'suspended'
export type InvitationStatus = 'pending' | 'expired' | 'accepted' | 'revoked'
export type NotificationStatus = 'pending' | 'requested' | 'failed'
export type InvitationScope = 'platform' | 'company'

export interface CompanyProfileInput {
  name: string
  email: string
  phone: string | null
  street: string
  house_number: string
  postal_code: string
  city: string
  country_code: string
}

export interface CompanySettingsProfile extends CompanyProfileInput {
  id: string
  slug: string
}

export interface CreateCompanyInput extends CompanyProfileInput {
  slug: string
  initial_admin_email: string
}

export interface Company extends CompanyProfileInput {
  id: string
  slug: string
  status: CompanyStatus
  suspended_at: string | null
  suspension_reason: string | null
}

export interface CompanyInvitation {
  id: string
  email: string
  roles: CompanyRole[]
  is_initial_admin: boolean
  status: InvitationStatus
  notification_status: NotificationStatus
  last_issued_at: string
  expires_at: string
  accepted_at: string | null
  revoked_at: string | null
}

export interface Workspace {
  membership_id: string
  company: { id: string; name: string; slug: string }
  roles: CompanyRole[]
}

export interface WorkspaceContext extends Workspace {
  onCompanyNameChanged?: (name: string) => void
}

export interface Pagination {
  current_page: number
  last_page: number
  per_page: number
  total: number
}

export interface Page<T> {
  items: T[]
  pagination: Pagination
}

export interface InvitationInput {
  email: string
  roles?: CompanyRole[]
}
