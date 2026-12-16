import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { PreferencesProvider } from '@/app/providers/PreferencesProvider'
import { AuthContext } from '@/features/auth/context/AuthContext'
import type { AuthUser } from '@/features/auth/types/auth'
import type { Workspace } from '@/features/companies/types/companies'
import { serviceRequestApi } from '@/features/service-requests/api/serviceRequestApi'
import RequestDetailPage from '@/features/service-requests/pages/RequestDetailPage'
import type { RequestDetails } from '@/features/service-requests/types/serviceRequests'
import { deWorkOrders as copy } from '@/i18n/locales/de/workOrders'

import { workOrderApi } from '../api/workOrderApi'
import { WorkOrderAccessGate } from '../components/WorkOrderAccessGate'
import type { WorkOrderDetails } from '../types/workOrders'
import WorkOrderDetailPage from './WorkOrderDetailPage'
import WorkOrderFormPage from './WorkOrderFormPage'
import WorkOrderListPage from './WorkOrderListPage'

vi.mock('../api/workOrderApi', () => ({
  workOrderApi: {
    list: vi.fn(),
    get: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    technicians: vi.fn(),
    assign: vi.fn(),
    transition: vi.fn(),
  },
}))
vi.mock('@/features/service-requests/api/serviceRequestApi', () => ({
  serviceRequestApi: {
    list: vi.fn(),
    get: vi.fn(),
  },
}))

const account: AuthUser = {
  id: 'user-id',
  first_name: 'Max',
  last_name: 'Mustermann',
  full_name: 'Max Mustermann',
  email: 'admin@example.test',
  email_verified: true,
  is_super_admin: false,
  has_password: true,
  google_linked: false,
}
const workspace: Workspace = {
  membership_id: 'membership-1',
  company: { id: 'company-1', name: 'Nordwerk Service', slug: 'nordwerk' },
  roles: ['company_admin'],
}
const techWorkspace: Workspace = { ...workspace, membership_id: 'tech-1', roles: ['technician'] }
const contact = {
  contact_name: 'Anna Beispiel',
  email: 'anna@example.test',
  phone: null,
  street: 'Musterstraße',
  house_number: '10',
  postal_code: '20095',
  city: 'Hamburg',
  country_code: 'DE',
}
const parent: RequestDetails = {
  ...contact,
  id: 'request-1',
  reference: 'request-1',
  source: 'internal',
  status: 'accepted',
  held_from_status: null,
  subject: 'Heizung reparieren',
  description: 'Heizung funktioniert nicht',
  customer_id: 'customer-1',
  customer_address_id: 'address-1',
  created_at: '2026-12-16T00:00:00Z',
  updated_at: null,
  editable: false,
  available_actions: ['hold', 'cancel'],
  history: [],
}
const record: WorkOrderDetails = {
  ...contact,
  id: 'order-1',
  reference: 'order-1',
  service_request_id: parent.id,
  service_request_status: 'accepted',
  title: 'Heizung prüfen',
  description: 'Heizung und Thermostat prüfen',
  status: 'unassigned',
  held_from_status: null,
  assigned_technician: null,
  created_at: '2026-12-16T00:00:00Z',
  updated_at: null,
  editable: true,
  can_assign: true,
  available_actions: ['cancel'],
  history: [],
}
const tech = { id: 'tech-1', name: 'Erika Muster' }
const replacement = { id: 'tech-2', name: 'Maria Beispiel' }
const assigned: WorkOrderDetails = {
  ...record,
  status: 'assigned',
  assigned_technician: tech,
  available_actions: ['hold', 'cancel'],
}
const technicianOrder: WorkOrderDetails = {
  ...assigned,
  editable: false,
  can_assign: false,
  available_actions: ['start', 'hold'],
}
const base = '/app/workspaces/company-1/work-orders'
const detail = `${base}/order-1`
const pagination = { current_page: 1, last_page: 1, per_page: 20, total: 1 }

function renderOrders(path = base, context = workspace) {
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
            <Route path="/app/workspaces/:companyId" element={<Outlet context={context} />}>
              <Route index element={<p>Workspace overview</p>} />
              <Route path="service-requests/:requestId" element={<RequestDetailPage />} />
              <Route element={<WorkOrderAccessGate />}>
                <Route path="work-orders" element={<WorkOrderListPage />} />
                <Route path="work-orders/:orderId" element={<WorkOrderDetailPage />} />
                <Route element={<WorkOrderAccessGate managerOnly />}>
                  <Route path="work-orders/new" element={<WorkOrderFormPage />} />
                  <Route path="work-orders/:orderId/edit" element={<WorkOrderFormPage />} />
                </Route>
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
  vi.mocked(workOrderApi.list)
    .mockReset()
    .mockResolvedValue({ items: [record], pagination })
  vi.mocked(workOrderApi.get).mockReset().mockResolvedValue(record)
  vi.mocked(workOrderApi.create).mockReset().mockResolvedValue(record)
  vi.mocked(workOrderApi.update).mockReset().mockResolvedValue(record)
  vi.mocked(workOrderApi.technicians)
    .mockReset()
    .mockResolvedValue({ items: [tech, replacement], pagination })
  vi.mocked(workOrderApi.assign).mockReset().mockResolvedValue(assigned)
  vi.mocked(workOrderApi.transition).mockReset().mockResolvedValue(record)
  vi.mocked(serviceRequestApi.list)
    .mockReset()
    .mockResolvedValue({ items: [parent], pagination })
  vi.mocked(serviceRequestApi.get).mockReset().mockResolvedValue(parent)
})

describe('work order pages', () => {
  it('links the service request to its work orders and translates the first work start event', async () => {
    vi.mocked(serviceRequestApi.get).mockResolvedValue({
      ...parent,
      status: 'in_progress',
      available_actions: [],
      history: [
        {
          action: 'start_work',
          from_status: 'accepted',
          to_status: 'in_progress',
          reason: null,
          actor_id: account.id,
          expected_resume_date: null,
          created_at: null,
        },
      ],
    })
    renderOrders('/app/workspaces/company-1/service-requests/request-1')
    expect(await screen.findByRole('link', { name: copy.viewOrders })).toHaveAttribute(
      'href',
      `${base}?request=request-1`,
    )
    expect(screen.getByRole('link', { name: copy.create })).toHaveAttribute(
      'href',
      `${base}/new?request=request-1`,
    )
    expect(screen.getByText('Arbeit gestartet')).toBeVisible()
  })

  it('lists workspace orders and uses a parent query filter', async () => {
    renderOrders(`${base}?request=request-1`)
    expect(await screen.findByText(record.title)).toBeVisible()
    expect(screen.getByRole('link', { name: copy.create })).toHaveAttribute(
      'href',
      `${base}/new?request=request-1`,
    )
    expect(workOrderApi.list).toHaveBeenCalledWith(
      'company-1',
      { search: '', status: '', scope: 'all', requestId: 'request-1' },
      1,
      expect.any(AbortSignal),
    )
    await userEvent.type(screen.getByRole('searchbox', { name: copy.search }), 'Heizung')
    await userEvent.selectOptions(screen.getByRole('combobox', { name: copy.status }), 'assigned')
    await userEvent.click(screen.getByRole('button', { name: copy.filter }))
    await waitFor(() =>
      expect(workOrderApi.list).toHaveBeenLastCalledWith(
        'company-1',
        { search: 'Heizung', status: 'assigned', scope: 'all', requestId: 'request-1' },
        1,
        expect.any(AbortSignal),
      ),
    )
  })

  it('redirects technician-only users away from create and lists their assignments', async () => {
    renderOrders(`${base}/new`, techWorkspace)
    expect(await screen.findByRole('heading', { name: copy.myOrders })).toBeVisible()
    expect(workOrderApi.list).toHaveBeenCalledWith(
      'company-1',
      { search: '', status: '', scope: 'mine', requestId: '' },
      1,
      expect.any(AbortSignal),
    )
    expect(screen.queryByRole('link', { name: copy.create })).not.toBeInTheDocument()
    expect(serviceRequestApi.list).not.toHaveBeenCalled()
    expect(serviceRequestApi.get).not.toHaveBeenCalled()
  })

  it('allows dispatcher to create an order from an accepted request', async () => {
    renderOrders(`${base}/new?request=request-1`, { ...workspace, roles: ['dispatcher'] })
    const title = await screen.findByRole('textbox', { name: copy.title })
    await userEvent.clear(title)
    await userEvent.type(title, record.title)
    await userEvent.click(screen.getByRole('button', { name: copy.create }))
    await waitFor(() =>
      expect(workOrderApi.create).toHaveBeenCalledWith('company-1', {
        title: record.title,
        description: parent.description,
        service_request_id: parent.id,
      }),
    )
  })

  it('does not render a creation form for a request awaiting review', async () => {
    vi.mocked(serviceRequestApi.get).mockResolvedValue({ ...parent, status: 'under_review' })
    renderOrders(`${base}/new?request=request-1`)
    expect(await screen.findByText(copy.parentNotReady)).toBeVisible()
    expect(screen.queryByRole('button', { name: copy.create })).not.toBeInTheDocument()
  })

  it('assigns an eligible technician and never offers managers an unauthorized start action', async () => {
    renderOrders(detail)
    await userEvent.selectOptions(
      await screen.findByRole('combobox', { name: copy.selectTechnician }),
      tech.id,
    )
    expect(screen.queryByRole('option', { name: copy.actions.start })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: copy.assign }))
    await waitFor(() =>
      expect(workOrderApi.assign).toHaveBeenCalledWith('company-1', record.id, {
        membership_id: tech.id,
        reason: null,
      }),
    )
  })

  it('requires a new technician and a reason when reassigning', async () => {
    vi.mocked(workOrderApi.get).mockResolvedValue(assigned)
    renderOrders(detail)
    const picker = await screen.findByRole('combobox', { name: copy.selectTechnician })
    expect(screen.queryByRole('option', { name: tech.name })).not.toBeInTheDocument()
    await userEvent.selectOptions(picker, replacement.id)
    const reason = screen.getByRole('textbox', { name: copy.reason })
    expect(reason).toBeRequired()
    await userEvent.type(reason, 'Schichtwechsel')
    await userEvent.click(screen.getByRole('button', { name: copy.reassign }))
    await waitFor(() =>
      expect(workOrderApi.assign).toHaveBeenCalledWith('company-1', record.id, {
        membership_id: replacement.id,
        reason: 'Schichtwechsel',
      }),
    )
  })

  it('assigned technician sees job instructions and start without manager-only controls', async () => {
    vi.mocked(workOrderApi.get).mockResolvedValue(technicianOrder)
    renderOrders(detail, techWorkspace)
    expect(await screen.findByText(record.description)).toBeVisible()
    expect(screen.queryByRole('link', { name: copy.viewParent })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: copy.edit })).not.toBeInTheDocument()
    expect(workOrderApi.technicians).not.toHaveBeenCalled()
    expect(screen.queryByRole('option', { name: copy.actions.cancel })).not.toBeInTheDocument()
    await userEvent.selectOptions(
      screen.getByRole('combobox', { name: copy.selectAction }),
      'start',
    )
    await userEvent.click(
      screen.getByRole('button', { name: `${copy.confirm}: ${copy.actions.start}` }),
    )
    await waitFor(() =>
      expect(workOrderApi.transition).toHaveBeenCalledWith('company-1', record.id, 'start', {
        reason: null,
      }),
    )
  })

  it('submits a required hold reason and optional date', async () => {
    vi.mocked(workOrderApi.get).mockResolvedValue({
      ...technicianOrder,
      status: 'in_progress',
      available_actions: ['hold'],
    })
    renderOrders(detail, techWorkspace)
    await userEvent.selectOptions(
      await screen.findByRole('combobox', { name: copy.selectAction }),
      'hold',
    )
    const reason = screen.getByRole('textbox', { name: copy.reason })
    expect(reason).toBeRequired()
    await userEvent.type(reason, 'Ersatzteile fehlen')
    await userEvent.click(
      screen.getByRole('button', { name: `${copy.confirm}: ${copy.actions.hold}` }),
    )
    await waitFor(() =>
      expect(workOrderApi.transition).toHaveBeenCalledWith('company-1', record.id, 'hold', {
        reason: 'Ersatzteile fehlen',
        expected_resume_date: null,
      }),
    )
    expect(workOrderApi.technicians).not.toHaveBeenCalled()
  })
})
