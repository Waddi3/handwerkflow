import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PreferencesProvider } from '@/app/providers/PreferencesProvider'
import { AuthContext } from '@/features/auth/context/AuthContext'
import type { AuthUser } from '@/features/auth/types/auth'
import type { Workspace } from '@/features/companies/types/companies'
import { technicianApi } from '@/features/technicians/api/technicianApi'
import type { TechnicianProfile } from '@/features/technicians/types/technicians'
import { workOrderApi } from '@/features/work-orders/api/workOrderApi'
import type { WorkOrderDetails } from '@/features/work-orders/types/workOrders'
import { deScheduling as copy } from '@/i18n/locales/de/scheduling'
import { appointmentApi } from '../api/appointmentApi'
import { AppointmentAccessGate } from '../components/AppointmentAccessGate'
import { PublicAppointments } from '../components/AppointmentUi'
import type { Appointment } from '../types/appointments'
import AppointmentDetailPage from './AppointmentDetailPage'
import AppointmentFormPage from './AppointmentFormPage'
import CalendarPage from './CalendarPage'

vi.mock('../api/appointmentApi', () => ({
  appointmentApi: {
    calendar: vi.fn(),
    get: vi.fn(),
    create: vi.fn(),
    reschedule: vi.fn(),
    cancel: vi.fn(),
  },
}))
vi.mock('@/features/technicians/api/technicianApi', () => ({
  technicianApi: { list: vi.fn(), get: vi.fn(), availability: vi.fn() },
}))
vi.mock('@/features/work-orders/api/workOrderApi', () => ({
  workOrderApi: { list: vi.fn(), get: vi.fn() },
}))
const account: AuthUser = {
  id: 'u',
  first_name: 'Admin',
  last_name: 'Example',
  full_name: 'Admin Example',
  email: 'admin@example.test',
  email_verified: true,
  is_super_admin: false,
  has_password: true,
  google_linked: false,
}
const workspace: Workspace = {
  membership_id: 'admin',
  company: { id: 'c', name: 'Nordwerk Service', slug: 'nordwerk' },
  roles: ['company_admin'],
}
const profile: TechnicianProfile = {
  id: 'p',
  membership_id: 'm',
  name: 'technician example',
  email: 'technician@example.test',
  specialization: null,
  skills: [],
  work_phone: null,
  timezone: 'Europe/Berlin',
  status: 'active',
  membership_eligible: true,
  assignable: true,
  has_working_hours: true,
  can_manage: true,
  deactivated_at: null,
  deactivation_reason: null,
  created_at: null,
  updated_at: null,
}
const order: WorkOrderDetails = {
  id: 'w',
  reference: 'w',
  service_request_id: 'r',
  service_request_status: 'accepted',
  status: 'assigned',
  held_from_status: null,
  assigned_technician: { id: 'm', name: profile.name },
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
const record: Appointment = {
  id: 'a',
  work_order_id: 'w',
  work_order_title: order.title,
  work_order_status: 'assigned',
  service_request_id: 'r',
  technician_id: 'p',
  membership_id: 'm',
  technician_name: profile.name,
  contact_name: order.contact_name,
  street: order.street,
  house_number: order.house_number,
  postal_code: order.postal_code,
  city: order.city,
  country_code: order.country_code,
  status: 'scheduled',
  starts_at: '2026-12-21T08:00:00Z',
  ends_at: '2026-12-21T09:00:00Z',
  local_starts_at: '2026-12-21T09:00',
  local_ends_at: '2026-12-21T10:00',
  timezone: 'Europe/Berlin',
  shared_with_customer: false,
  notes: null,
  created_at: null,
  updated_at: null,
  cancelled_at: null,
  cancellation_reason: null,
  can_cancel: true,
  can_reschedule: true,
  history: [],
}
const pagination = { current_page: 1, last_page: 1, per_page: 20, total: 1 }
const base = '/app/workspaces/c/calendar'
function renderPage(path = base + '?date=2026-12-21', context = workspace) {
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
              <Route index element={<p>Overview</p>} />
              <Route element={<AppointmentAccessGate />}>
                <Route path="calendar" element={<CalendarPage />} />
                <Route path="calendar/:appointmentId" element={<AppointmentDetailPage />} />
              </Route>
              <Route element={<AppointmentAccessGate managerOnly />}>
                <Route path="calendar/new" element={<AppointmentFormPage />} />
                <Route
                  path="calendar/:appointmentId/reschedule"
                  element={<AppointmentFormPage />}
                />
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
  vi.mocked(appointmentApi.calendar).mockResolvedValue({
    items: [record],
    total: 1,
    truncated: false,
  })
  vi.mocked(appointmentApi.get).mockResolvedValue(record)
  vi.mocked(appointmentApi.create).mockResolvedValue(record)
  vi.mocked(appointmentApi.reschedule).mockResolvedValue(record)
  vi.mocked(appointmentApi.cancel).mockResolvedValue({
    ...record,
    status: 'cancelled',
    can_cancel: false,
    can_reschedule: false,
  })
  vi.mocked(technicianApi.list).mockResolvedValue({ items: [profile], pagination })
  vi.mocked(technicianApi.get).mockResolvedValue(profile)
  vi.mocked(technicianApi.availability).mockResolvedValue({
    timezone: profile.timezone,
    working_hours: [{ weekday: 1, starts_at: '08:00', ends_at: '17:00' }],
    unavailability: { items: [], pagination: { ...pagination, total: 0 } },
  })
  vi.mocked(workOrderApi.get).mockResolvedValue(order)
  vi.mocked(workOrderApi.list).mockResolvedValue({ items: [order], pagination })
})
describe('appointment pages', () => {
  it('shows appointments and switches the calendar date range', async () => {
    renderPage()
    expect(await screen.findByText(order.title)).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: copy.views.month }))
    await waitFor(() =>
      expect(appointmentApi.calendar).toHaveBeenLastCalledWith(
        'c',
        expect.objectContaining({ from: '2026-11-30', to: '2027-01-04' }),
        expect.any(AbortSignal),
      ),
    )
  })
  it('restricts technicians to their own calendar and prevents scheduling', async () => {
    renderPage(base + '/new', { ...workspace, membership_id: 'm', roles: ['technician'] })
    expect(await screen.findByRole('heading', { name: copy.myCalendar })).toBeVisible()
    await waitFor(() =>
      expect(appointmentApi.calendar).toHaveBeenCalledWith(
        'c',
        expect.objectContaining({ scope: 'mine' }),
        expect.any(AbortSignal),
      ),
    )
    expect(screen.queryByRole('link', { name: copy.newAppointment })).not.toBeInTheDocument()
    expect(technicianApi.list).not.toHaveBeenCalled()
  })
  it('schedules an assigned work order with explicit sharing and local times', async () => {
    renderPage(base + '/new?order=w&date=2026-12-21')
    fireEvent.change(await screen.findByLabelText(copy.startsAt), {
      target: { value: '2026-12-21T09:00' },
    })
    fireEvent.change(screen.getByLabelText(copy.endsAt), { target: { value: '2026-12-21T10:00' } })
    await userEvent.click(screen.getByRole('checkbox', { name: copy.share }))
    await userEvent.click(screen.getByRole('button', { name: copy.save }))
    await waitFor(() =>
      expect(appointmentApi.create).toHaveBeenCalledWith('c', {
        work_order_id: 'w',
        starts_at: '2026-12-21T09:00',
        ends_at: '2026-12-21T10:00',
        timezone: 'Europe/Berlin',
        notes: null,
        shared_with_customer: true,
      }),
    )
  })
  it('reschedules with a reason without changing work order or technician', async () => {
    renderPage(base + '/a/reschedule')
    fireEvent.change(await screen.findByLabelText(copy.startsAt), {
      target: { value: '2026-12-21T11:00' },
    })
    fireEvent.change(screen.getByLabelText(copy.endsAt), { target: { value: '2026-12-21T12:00' } })
    await userEvent.type(screen.getByLabelText(copy.reason), 'Customer requested change')
    await userEvent.click(screen.getByRole('button', { name: copy.rescheduleSave }))
    await waitFor(() =>
      expect(appointmentApi.reschedule).toHaveBeenCalledWith('c', 'a', {
        starts_at: '2026-12-21T11:00',
        ends_at: '2026-12-21T12:00',
        timezone: 'Europe/Berlin',
        notes: null,
        shared_with_customer: false,
        reason: 'Customer requested change',
      }),
    )
  })
  it('requires an explicit cancellation confirmation', async () => {
    renderPage(base + '/a')
    await userEvent.click(await screen.findByRole('button', { name: copy.cancelAppointment }))
    expect(appointmentApi.cancel).not.toHaveBeenCalled()
    await userEvent.type(screen.getByLabelText(copy.reason), 'Cancelled by customer')
    vi.mocked(appointmentApi.get).mockResolvedValue({
      ...record,
      status: 'cancelled',
      can_cancel: false,
      can_reschedule: false,
    })
    await userEvent.click(screen.getByRole('button', { name: copy.confirmCancellation }))
    await waitFor(() =>
      expect(appointmentApi.cancel).toHaveBeenCalledWith('c', 'a', 'Cancelled by customer'),
    )
  })
  it('does not expose appointment actions or notes through public tracking projection', () => {
    render(
      <PreferencesProvider>
        <PublicAppointments
          items={[
            {
              status: 'scheduled',
              starts_at: record.starts_at,
              ends_at: record.ends_at,
              timezone: record.timezone,
            },
          ]}
        />
      </PreferencesProvider>,
    )
    expect(screen.getByRole('heading', { name: copy.publicAppointments })).toBeVisible()
    expect(screen.queryByText(profile.name)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: copy.cancelAppointment })).not.toBeInTheDocument()
  })
})
