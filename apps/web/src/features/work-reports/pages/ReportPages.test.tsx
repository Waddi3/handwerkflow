import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PreferencesProvider } from '@/app/providers/PreferencesProvider'
import { AuthContext } from '@/features/auth/context/AuthContext'
import type { AuthUser } from '@/features/auth/types/auth'
import type { Workspace } from '@/features/companies/types/companies'
import { workOrderApi } from '@/features/work-orders/api/workOrderApi'
import type { WorkOrderDetails } from '@/features/work-orders/types/workOrders'
import { deWorkReports as copy } from '@/i18n/locales/de/workReports'
import { attachmentApi } from '../api/attachmentApi'
import { reportApi } from '../api/reportApi'
import { ReportAccessGate } from '../components/ReportAccessGate'
import type { WorkReport } from '../types/workReports'
import ReportDetailPage from './ReportDetailPage'
import ReportFormPage from './ReportFormPage'
import ReportListPage from './ReportListPage'

vi.mock('../api/attachmentApi', () => ({
  attachmentApi: { list: vi.fn(), upload: vi.fn(), remove: vi.fn(), download: vi.fn() },
}))
vi.mock('../api/reportApi', () => ({
  reportApi: { list: vi.fn(), get: vi.fn(), create: vi.fn(), update: vi.fn(), transition: vi.fn() },
}))
vi.mock('@/features/work-orders/api/workOrderApi', () => ({
  workOrderApi: { list: vi.fn(), get: vi.fn() },
}))
const user: AuthUser = {
  id: 'u',
  first_name: 'Example',
  last_name: 'User',
  full_name: 'Example User',
  email: 'example@example.test',
  email_verified: true,
  is_super_admin: false,
  has_password: true,
  google_linked: false,
}
const manager: Workspace = {
  membership_id: 'admin',
  company: { id: 'c', name: 'Nordwerk Service', slug: 'nordwerk' },
  roles: ['company_admin'],
}
const technician: Workspace = { ...manager, membership_id: 'm', roles: ['technician'] }
const order: WorkOrderDetails = {
  id: 'w',
  reference: 'w',
  service_request_id: 's',
  service_request_status: 'in_progress',
  status: 'in_progress',
  held_from_status: null,
  assigned_technician: { id: 'm', name: 'Technician Example' },
  title: 'Heizungsreparatur',
  description: 'Repair',
  contact_name: 'Anna Beispiel',
  street: 'Musterstraße',
  house_number: '10',
  postal_code: '20095',
  city: 'Hamburg',
  country_code: 'DE',
  email: null,
  phone: null,
  created_at: null,
  updated_at: null,
  editable: false,
  can_assign: false,
  available_actions: [],
  history: [],
}
const report: WorkReport = {
  id: 'r',
  work_order_id: 'w',
  work_order_title: order.title,
  work_order_status: 'in_progress',
  service_request_id: 's',
  membership_id: 'm',
  technician_name: 'Technician Example',
  reviewer_name: null,
  version: 2,
  status: 'draft',
  outcome: 'completed',
  summary: 'Repaired heating',
  notes: null,
  total_minutes: 90,
  time_entries: [{ date: '2000-01-01', kind: 'labor', minutes: 90, description: null }],
  materials: [],
  submitted_at: null,
  reviewed_at: null,
  review_reason: null,
  created_at: null,
  updated_at: null,
  available_actions: ['update', 'submit'],
  history: [],
}
const pagination = { current_page: 1, last_page: 1, per_page: 20, total: 1 }
const base = '/app/workspaces/c/work-reports'
function renderPage(path: string, context: Workspace) {
  return render(
    <PreferencesProvider>
      <AuthContext.Provider
        value={{
          session: { status: 'authenticated', user },
          login: vi.fn(),
          register: vi.fn(),
          logout: vi.fn(),
          refresh: vi.fn(),
        }}
      >
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/app/workspaces/:companyId" element={<Outlet context={context} />}>
              <Route index element={<p>Overview</p>} />
              <Route element={<ReportAccessGate />}>
                <Route path="work-reports" element={<ReportListPage />} />
                <Route path="work-reports/:reportId" element={<ReportDetailPage />} />
              </Route>
              <Route element={<ReportAccessGate writerOnly />}>
                <Route path="work-reports/new" element={<ReportFormPage />} />
                <Route path="work-reports/:reportId/edit" element={<ReportFormPage />} />
              </Route>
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
  vi.mocked(attachmentApi.list).mockResolvedValue({
    items: [],
    report_version: 2,
    editable: false,
    max_files: 10,
    max_file_bytes: 10485760,
  })
  vi.mocked(reportApi.list).mockResolvedValue({ items: [report], pagination })
  vi.mocked(reportApi.get).mockResolvedValue(report)
  vi.mocked(reportApi.create).mockResolvedValue(report)
  vi.mocked(reportApi.update).mockResolvedValue(report)
  vi.mocked(reportApi.transition).mockResolvedValue(report)
  vi.mocked(workOrderApi.get).mockResolvedValue(order)
  vi.mocked(workOrderApi.list).mockResolvedValue({ items: [order], pagination })
})
describe('work report pages', () => {
  it('shows company reports to managers without a create button', async () => {
    renderPage(base, manager)
    expect(await screen.findByText(order.title)).toBeVisible()
    expect(reportApi.list).toHaveBeenCalledWith(
      'c',
      expect.objectContaining({ scope: 'all' }),
      1,
      expect.any(AbortSignal),
    )
    expect(screen.queryByRole('link', { name: copy.create })).not.toBeInTheDocument()
  })
  it('scopes technicians to their own reports', async () => {
    renderPage(base, technician)
    expect(await screen.findByRole('heading', { name: copy.myReports })).toBeVisible()
    expect(screen.getByRole('link', { name: copy.create })).toBeVisible()
    expect(reportApi.list).toHaveBeenCalledWith(
      'c',
      expect.objectContaining({ scope: 'mine' }),
      1,
      expect.any(AbortSignal),
    )
  })
  it('blocks managers from creating reports without the technician role', async () => {
    renderPage(base + '/new', manager)
    expect(await screen.findByRole('heading', { name: copy.reports })).toBeVisible()
    expect(workOrderApi.list).not.toHaveBeenCalled()
  })
  it('links to an existing open report rather than creating another', async () => {
    renderPage(base + '/new?order=w', technician)
    expect(await screen.findByRole('link', { name: copy.openReport })).toHaveAttribute(
      'href',
      base + '/r',
    )
    expect(screen.queryByLabelText(copy.summary)).not.toBeInTheDocument()
  })
  it('creates a report with actual time and decimal material quantity', async () => {
    vi.mocked(reportApi.list).mockResolvedValue({
      items: [],
      pagination: { ...pagination, total: 0 },
    })
    renderPage(base + '/new?order=w', technician)
    await userEvent.type(await screen.findByLabelText(copy.summary), 'Fixed heating')
    await userEvent.selectOptions(screen.getByLabelText(copy.outcome), 'completed')
    await userEvent.click(screen.getByRole('button', { name: copy.addTime }))
    fireEvent.change(screen.getByLabelText(copy.timeDate), { target: { value: '2000-01-01' } })
    fireEvent.change(screen.getByLabelText(copy.minutes), { target: { value: '90' } })
    await userEvent.click(screen.getByRole('button', { name: copy.addMaterial }))
    await userEvent.type(screen.getByLabelText(copy.materialName), 'Copper pipe')
    await userEvent.clear(screen.getByLabelText(copy.quantity))
    await userEvent.type(screen.getByLabelText(copy.quantity), '2,5')
    await userEvent.type(screen.getByLabelText(copy.unit), 'm')
    await userEvent.click(screen.getByRole('button', { name: copy.save }))
    await waitFor(() =>
      expect(reportApi.create).toHaveBeenCalledWith('c', {
        work_order_id: 'w',
        summary: 'Fixed heating',
        outcome: 'completed',
        notes: null,
        time_entries: [{ date: '2000-01-01', kind: 'labor', minutes: 90, description: null }],
        materials: [{ description: 'Copper pipe', quantity: '2.5', unit: 'm' }],
      }),
    )
  })
  it('submits with the currently loaded revision', async () => {
    renderPage(base + '/r', technician)
    await userEvent.selectOptions(await screen.findByLabelText(copy.selectAction), 'submit')
    await userEvent.click(
      screen.getByRole('button', { name: copy.confirm + ': ' + copy.actions.submit }),
    )
    await waitFor(() =>
      expect(reportApi.transition).toHaveBeenCalledWith('c', 'r', 'submit', {
        version: 2,
        reason: null,
      }),
    )
  })
  it('requests changes with a reason', async () => {
    vi.mocked(reportApi.get).mockResolvedValue({
      ...report,
      status: 'submitted',
      available_actions: ['request_changes', 'approve'],
    })
    renderPage(base + '/r', manager)
    await userEvent.selectOptions(
      await screen.findByLabelText(copy.selectAction),
      'request_changes',
    )
    await userEvent.type(screen.getByLabelText(copy.reason), 'Add travel time')
    await userEvent.click(
      screen.getByRole('button', { name: copy.confirm + ': ' + copy.actions.request_changes }),
    )
    await waitFor(() =>
      expect(reportApi.transition).toHaveBeenCalledWith('c', 'r', 'request_changes', {
        version: 2,
        reason: 'Add travel time',
      }),
    )
  })
  it('warns managers before approving a final report', async () => {
    vi.mocked(reportApi.get).mockResolvedValue({
      ...report,
      status: 'submitted',
      available_actions: ['approve'],
    })
    renderPage(base + '/r', manager)
    await userEvent.selectOptions(await screen.findByLabelText(copy.selectAction), 'approve')
    expect(screen.getByText(copy.approveFinalHint)).toBeVisible()
    await userEvent.click(
      screen.getByRole('button', { name: copy.confirm + ': ' + copy.actions.approve }),
    )
    await waitFor(() =>
      expect(reportApi.transition).toHaveBeenCalledWith('c', 'r', 'approve', {
        version: 2,
        reason: null,
      }),
    )
  })
  it('does not offer transitions the backend has not authorized', async () => {
    vi.mocked(reportApi.get).mockResolvedValue({
      ...report,
      status: 'submitted',
      available_actions: [],
    })
    renderPage(base + '/r', technician)
    expect(await screen.findByText(copy.readOnly)).toBeVisible()
    expect(screen.queryByLabelText(copy.selectAction)).not.toBeInTheDocument()
  })
})
