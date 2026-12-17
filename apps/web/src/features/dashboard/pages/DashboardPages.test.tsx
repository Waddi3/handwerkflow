import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { PreferencesProvider } from '@/app/providers/PreferencesProvider'
import { AuthContext } from '@/features/auth/context/AuthContext'
import type { AuthUser } from '@/features/auth/types/auth'
import type { Workspace } from '@/features/companies/types/companies'
import { deCompanies as common } from '@/i18n/locales/de/companies'
import { deDashboard as copy } from '@/i18n/locales/de/dashboard'
import { getApiHealth } from '@/shared/lib/api/health'

import { dashboardApi } from '../api/dashboardApi'
import type { CompanyDashboard, PersonalDashboard, PlatformDashboard } from '../types/dashboard'
import PlatformDashboardPage from './PlatformDashboardPage'
import WorkspaceDashboardPage from './WorkspaceDashboardPage'

vi.mock('@/shared/lib/api/health', () => ({ getApiHealth: vi.fn() }))

vi.mock('../api/dashboardApi', () => ({ dashboardApi: { platform: vi.fn(), workspace: vi.fn() } }))

const account: AuthUser = {
  id: 'u',
  first_name: 'Admin',
  last_name: 'Example',
  full_name: 'Admin Example',
  email: 'admin@example.test',
  email_verified: true,
  is_super_admin: true,
  has_password: true,
  google_linked: false,
}
const workspace: Workspace = {
  membership_id: 'm',
  company: { id: 'c', name: 'Nordwerk Service', slug: 'nordwerk' },
  roles: ['company_admin'],
}
const generated = '2026-12-16T12:00:00Z'
const end = '2026-12-23T12:00:00Z'
const platform: PlatformDashboard = {
  generated_at: generated,
  companies: { total: 8, active: 6, suspended: 2, active_without_verified_admin: 1 },
  recent_companies: [{ id: 'first', name: 'Nordwerk Service', status: 'active' }],
}
const company: CompanyDashboard = {
  scope: 'company',
  generated_at: generated,
  appointment_window_ends_at: end,
  metrics: {
    customers_active: 42,
    requests_new: 3,
    requests_under_review: 2,
    requests_open: 8,
    requests_resolved: 1,
    work_orders_unassigned: 4,
    work_orders_active: 9,
    work_orders_on_hold: 1,
    work_orders_completed: 12,
    appointments_next_7_days: 1,
    reports_submitted: 1,
    reports_changes_requested: 1,
    technicians_assignable: 5,
  },
  queues: {
    requests_to_review: [
      { id: 's', subject: 'New heating service', status: 'new', created_at: generated },
    ],
    requests_to_close: [
      { id: 'closed', subject: 'Resolved request', status: 'resolved', created_at: generated },
    ],
    unassigned_work_orders: [
      { id: 'w', title: 'Unassigned installation', status: 'unassigned', created_at: generated },
    ],
    submitted_reports: [
      {
        id: 'r',
        work_order_id: 'w',
        work_order_title: 'Submitted repair',
        technician_name: 'Technician Example',
        status: 'submitted',
        updated_at: generated,
      },
    ],
    upcoming_appointments: [
      {
        id: 'a',
        work_order_id: 'w',
        work_order_title: 'Scheduled maintenance',
        technician_name: 'Technician Example',
        starts_at: '2026-12-17T09:00:00Z',
        ends_at: '2026-12-17T10:00:00Z',
        timezone: 'Europe/Berlin',
      },
    ],
  },
  team: { active_memberships: 7, inactive_memberships: 1, pending_invitations: 2 },
}
const personal: PersonalDashboard = {
  scope: 'mine',
  generated_at: generated,
  appointment_window_ends_at: end,
  metrics: {
    work_orders_assigned: 1,
    work_orders_in_progress: 2,
    work_orders_on_hold: 0,
    work_orders_completed: 3,
    appointments_next_7_days: 1,
    reports_draft: 1,
    reports_changes_requested: 1,
    reports_submitted: 0,
    reports_approved: 2,
  },
  queues: {
    active_work_orders: [
      { id: 'mine', title: 'Personal work order', status: 'in_progress', created_at: generated },
    ],
    reports_to_edit: [
      {
        id: 'my-report',
        work_order_id: 'mine',
        work_order_title: 'Personal report',
        technician_name: 'Technician Example',
        status: 'changes_requested',
        updated_at: generated,
      },
    ],
    upcoming_appointments: [
      {
        id: 'my-appt',
        work_order_id: 'mine',
        work_order_title: 'My appointment',
        technician_name: 'Technician Example',
        starts_at: '2026-12-17T09:00:00Z',
        ends_at: '2026-12-17T10:00:00Z',
        timezone: 'Europe/Berlin',
      },
    ],
  },
}
const base = '/app/workspaces/c'

function renderPage(path = base, context = workspace) {
  return render(
    <PreferencesProvider>
      <AuthContext.Provider
        value={{
          session: { status: 'authenticated', user: account },
          login: vi.fn(),
          register: vi.fn(),
          logout: vi.fn(),
          refresh: vi.fn(),
        }}
      >
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/platform/dashboard" element={<PlatformDashboardPage />} />
            <Route path="/app/workspaces/:companyId" element={<Outlet context={context} />}>
              <Route index element={<WorkspaceDashboardPage />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    </PreferencesProvider>,
  )
}

beforeEach(() => {
  localStorage.clear()
  vi.resetAllMocks()
  vi.mocked(dashboardApi.platform).mockResolvedValue(platform)
  vi.mocked(getApiHealth).mockResolvedValue({
    status: 'healthy',
    checks: { application: 'up', database: 'up' },
  })
  vi.mocked(dashboardApi.workspace).mockImplementation(async (_id, scope) =>
    scope === 'company' ? company : personal,
  )
})

describe('operational dashboards', () => {
  it('shows real platform totals and links to company records and creation', async () => {
    renderPage('/platform/dashboard')
    const metrics = await screen.findByRole('region', { name: copy.companyMetrics })
    expect(within(metrics).getByText('8')).toBeVisible()
    expect(within(metrics).getByText(copy.companiesWithoutAdmin)).toBeVisible()
    expect(screen.getByText('Nordwerk Service').closest('a')).toHaveAttribute(
      'href',
      '/platform/companies/first',
    )
    expect(screen.getByRole('link', { name: copy.createCompany })).toHaveAttribute(
      'href',
      '/platform/companies/new',
    )
    expect(screen.queryByText(copy.activeCustomers)).not.toBeInTheDocument()
    expect(dashboardApi.workspace).not.toHaveBeenCalled()
  })

  it('shows the actual API health on the platform dashboard and retries independently', async () => {
    vi.mocked(getApiHealth).mockRejectedValueOnce(new Error('Network error'))
    renderPage('/platform/dashboard')
    expect(await screen.findByText(copy.healthUnavailable)).toBeVisible()
    expect(await screen.findByText('Nordwerk Service')).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: copy.refreshHealth }))
    expect(await screen.findByText(copy.healthConnected)).toBeVisible()
    expect(dashboardApi.platform).toHaveBeenCalledTimes(1)
  })

  it('handles the empty platform and refreshes the snapshot', async () => {
    vi.mocked(dashboardApi.platform).mockResolvedValueOnce({
      ...platform,
      companies: { total: 0, active: 0, suspended: 0, active_without_verified_admin: 0 },
      recent_companies: [],
    })
    renderPage('/platform/dashboard')
    expect(await screen.findByText(copy.noCompanies)).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: copy.refresh }))
    expect(await screen.findByText('Nordwerk Service')).toBeVisible()
    expect(dashboardApi.platform).toHaveBeenCalledTimes(2)
  })

  it('shows company queues, actual metrics and direct scoped links', async () => {
    renderPage()
    expect(await screen.findByText('New heating service')).toBeVisible()
    expect(screen.getByText('New heating service').closest('a')).toHaveAttribute(
      'href',
      base + '/service-requests/s',
    )
    expect(screen.getByText('Resolved request').closest('a')).toHaveAttribute(
      'href',
      base + '/service-requests/closed',
    )
    expect(screen.getByText('Unassigned installation').closest('a')).toHaveAttribute(
      'href',
      base + '/work-orders/w',
    )
    expect(screen.getByText('Submitted repair').closest('a')).toHaveAttribute(
      'href',
      base + '/work-reports/r',
    )
    expect(screen.getByText('Scheduled maintenance').closest('a')).toHaveAttribute(
      'href',
      base + '/calendar/a',
    )
    expect(screen.getByText('42')).toBeVisible()
    expect(screen.getByText(copy.activeMembers)).toBeVisible()
    expect(screen.getByRole('link', { name: copy.viewTeam })).toHaveAttribute(
      'href',
      base + '/members',
    )
    expect(screen.getByRole('link', { name: copy.createRequest })).toHaveAttribute(
      'href',
      base + '/service-requests/new',
    )
    expect(dashboardApi.workspace).toHaveBeenCalledWith('c', 'company', expect.any(AbortSignal))
  })

  it('hides team and invitation metrics from a dispatcher even if an unexpected team object arrives', async () => {
    renderPage(base, { ...workspace, roles: ['dispatcher'] })
    expect(await screen.findByText('New heating service')).toBeVisible()
    expect(screen.queryByText(copy.activeMembers)).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: copy.viewTeam })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: copy.viewInvitations })).not.toBeInTheDocument()
  })

  it('requests personal scope for technicians and displays only personal actions and records', async () => {
    renderPage(base, { ...workspace, roles: ['technician'] })
    expect(await screen.findByText('Personal work order')).toBeVisible()
    expect(dashboardApi.workspace).toHaveBeenCalledWith('c', 'mine', expect.any(AbortSignal))
    expect(screen.getByText('Personal report').closest('a')).toHaveAttribute(
      'href',
      base + '/work-reports/my-report',
    )
    expect(screen.getByText('My appointment').closest('a')).toHaveAttribute(
      'href',
      base + '/calendar/my-appt',
    )
    expect(screen.getByRole('link', { name: copy.createReport })).toHaveAttribute(
      'href',
      base + '/work-reports/new',
    )
    expect(screen.queryByText(copy.activeCustomers)).not.toBeInTheDocument()
    expect(screen.queryByText(copy.teamTitle)).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: copy.createRequest })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: copy.companyScope })).not.toBeInTheDocument()
  })

  it('supports independent scope switching for a dual-role membership', async () => {
    renderPage(base, { ...workspace, roles: ['company_admin', 'technician'] })
    expect(await screen.findByText('New heating service')).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: copy.personalScope }))
    expect(await screen.findByText('Personal work order')).toBeVisible()
    expect(screen.getByRole('button', { name: copy.personalScope })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.queryByText('New heating service')).not.toBeInTheDocument()
    expect(screen.queryByText(copy.activeCustomers)).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: copy.companyScope }))
    expect(await screen.findByText('New heating service')).toBeVisible()
    expect(screen.queryByText('Personal work order')).not.toBeInTheDocument()
  })

  it('does not render a company snapshot in a personal scope', async () => {
    vi.mocked(dashboardApi.workspace).mockResolvedValueOnce(company)
    renderPage(base, { ...workspace, roles: ['technician'] })
    expect(await screen.findByText(copy.scopeMismatch)).toBeVisible()
    expect(screen.queryByText('New heating service')).not.toBeInTheDocument()
    expect(screen.queryByText(copy.activeCustomers)).not.toBeInTheDocument()
  })

  it('does not request operational information for a roleless workspace', async () => {
    renderPage(base, { ...workspace, roles: [] })
    expect(await screen.findByText(copy.unavailable)).toBeVisible()
    expect(dashboardApi.workspace).not.toHaveBeenCalled()
  })

  it('shows a shared error state and can retry a failed request', async () => {
    vi.mocked(dashboardApi.workspace).mockRejectedValueOnce(new Error('Network failed'))
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: common.retry }))
    expect(await screen.findByText('New heating service')).toBeVisible()
    await waitFor(() => expect(dashboardApi.workspace).toHaveBeenCalledTimes(2))
  })
})
