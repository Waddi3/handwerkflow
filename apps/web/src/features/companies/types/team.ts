import type { CompanyRole } from './companies'

export type MemberStatus = 'active' | 'inactive'

export interface CompanyMember {
  id: string
  user: { id: string; name: string; email: string }
  status: MemberStatus
  roles: CompanyRole[]
}

export interface MemberFilters {
  search: string
  status: MemberStatus | ''
  role: CompanyRole | ''
}

export const companyRoles: CompanyRole[] = ['company_admin', 'dispatcher', 'technician']

export function isCompanyRole(value: string): value is CompanyRole {
  return companyRoles.some((role) => role === value)
}
