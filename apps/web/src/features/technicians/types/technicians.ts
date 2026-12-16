import type { Page, Workspace } from '@/features/companies/types/companies'

export type TechnicianStatus = 'active' | 'inactive'
export type PeriodStatus = 'active' | 'cancelled'
export const periodKinds = ['leave', 'training', 'unavailable'] as const
export type PeriodKind = (typeof periodKinds)[number]
export interface TechnicianInput {
  specialization: string | null
  skills: string[]
  work_phone: string | null
  timezone: string
}
export interface TechnicianProfile extends TechnicianInput {
  id: string
  membership_id: string
  name: string
  email: string | null
  status: TechnicianStatus
  membership_eligible: boolean
  assignable: boolean
  has_working_hours: boolean
  can_manage: boolean
  deactivated_at: string | null
  deactivation_reason: string | null
  created_at: string | null
  updated_at: string | null
}
export interface EligibleMember {
  id: string
  name: string
  email: string | null
}
export interface WorkingHour {
  weekday: number
  starts_at: string
  ends_at: string
}
export interface PeriodInput {
  kind: PeriodKind
  starts_at: string
  ends_at: string
  reason: string | null
}
export interface UnavailabilityPeriod extends PeriodInput {
  id: string
  timezone: string
  status: PeriodStatus
  cancelled_at: string | null
  created_at: string | null
  updated_at: string | null
}
export interface WeeklySchedule {
  timezone: string
  working_hours: WorkingHour[]
}
export interface Availability extends WeeklySchedule {
  unavailability: Page<UnavailabilityPeriod>
}
export interface TechnicianFilters {
  search: string
  status: TechnicianStatus | ''
}
export interface AvailabilityFilters {
  from: string
  to: string
  status: PeriodStatus | ''
}
export function canManageTechnicians(workspace: Workspace) {
  return workspace.roles.includes('company_admin')
}
export function canViewTechnicians(workspace: Workspace) {
  return canManageTechnicians(workspace) || workspace.roles.includes('dispatcher')
}
export function canViewOwnProfile(workspace: Workspace) {
  return workspace.roles.includes('technician')
}
export function techniciansPath(companyId: string) {
  return `/app/workspaces/${encodeURIComponent(companyId)}/technicians`
}
export function technicianPath(companyId: string, id: string) {
  return `${techniciansPath(companyId)}/${encodeURIComponent(id)}`
}
