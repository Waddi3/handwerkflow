import type { Workspace } from '@/features/companies/types/companies'

export type CustomerType = 'individual' | 'business'
export type CustomerStatus = 'active' | 'archived'
export type CustomerStatusFilter = CustomerStatus | 'all'

export interface CustomerProfileInput {
  type: CustomerType
  first_name: string | null
  last_name: string | null
  business_name: string | null
  email: string | null
  phone: string | null
}

export interface Customer extends CustomerProfileInput {
  id: string
  display_name: string
  status: CustomerStatus
  archived_at: string | null
}

export interface CustomerAddressInput {
  label: string | null
  street: string
  house_number: string | null
  postal_code: string
  city: string
  country_code: string
}

export interface CustomerAddress extends CustomerAddressInput {
  id: string
  status: CustomerStatus
  archived_at: string | null
}

export interface CustomerFilters {
  search: string
  type: CustomerType | ''
  status: CustomerStatusFilter
}

export function canManageCustomers(workspace: Workspace): boolean {
  return workspace.roles.includes('company_admin') || workspace.roles.includes('dispatcher')
}

export function canArchiveCustomers(workspace: Workspace): boolean {
  return workspace.roles.includes('company_admin')
}

export function customersPath(companyId: string): string {
  return `/app/workspaces/${encodeURIComponent(companyId)}/customers`
}

export function customerPath(companyId: string, customerId: string): string {
  return `${customersPath(companyId)}/${encodeURIComponent(customerId)}`
}
