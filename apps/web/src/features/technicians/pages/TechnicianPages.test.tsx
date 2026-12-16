import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PreferencesProvider } from '@/app/providers/PreferencesProvider'
import { AuthContext } from '@/features/auth/context/AuthContext'
import type { AuthUser } from '@/features/auth/types/auth'
import type { Workspace } from '@/features/companies/types/companies'
import { deTechnicians as copy } from '@/i18n/locales/de/technicians'
import { technicianApi } from '../api/technicianApi'
import { TechnicianAccessGate } from '../components/TechnicianAccessGate'
import type { Availability, TechnicianProfile } from '../types/technicians'
import TechnicianDetailPage from './TechnicianDetailPage'
import TechnicianFormPage from './TechnicianFormPage'
import TechnicianListPage from './TechnicianListPage'

vi.mock('../api/technicianApi', () => ({
  technicianApi: {
    list: vi.fn(),
    eligibleMembers: vi.fn(),
    me: vi.fn(),
    get: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    deactivate: vi.fn(),
    reactivate: vi.fn(),
    availability: vi.fn(),
    updateHours: vi.fn(),
    createPeriod: vi.fn(),
    updatePeriod: vi.fn(),
    cancelPeriod: vi.fn(),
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
  membership_id: 'member-admin',
  company: { id: 'company-1', name: 'Nordwerk Service', slug: 'nordwerk' },
  roles: ['company_admin'],
}
const techWorkspace: Workspace = { ...workspace, membership_id: 'tech-1', roles: ['technician'] }
const profile: TechnicianProfile = {
  id: 'profile-1',
  membership_id: 'tech-1',
  name: 'Thomas Müller',
  email: 'technician@example.test',
  specialization: 'Heating',
  skills: ['Repair'],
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
const pagination = { current_page: 1, last_page: 1, per_page: 20, total: 1 }
const availability: Availability = {
  timezone: profile.timezone,
  working_hours: [{ weekday: 1, starts_at: '08:00', ends_at: '12:00' }],
  unavailability: { items: [], pagination: { ...pagination, total: 0 } },
}
const base = '/app/workspaces/company-1/technicians'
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
            <Route path="/app/workspaces/:companyId" element={<Outlet context={context} />}>
              <Route index element={<p>Workspace overview</p>} />
              <Route element={<TechnicianAccessGate mode="directory" />}>
                <Route path="technicians" element={<TechnicianListPage />} />
              </Route>
              <Route element={<TechnicianAccessGate mode="manage" />}>
                <Route path="technicians/new" element={<TechnicianFormPage />} />
                <Route path="technicians/:technicianId/edit" element={<TechnicianFormPage />} />
              </Route>
              <Route element={<TechnicianAccessGate mode="view" />}>
                <Route path="technicians/:technicianId" element={<TechnicianDetailPage />} />
              </Route>
              <Route element={<TechnicianAccessGate mode="own" />}>
                <Route path="technicians/me" element={<TechnicianDetailPage own />} />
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
  vi.mocked(technicianApi.list).mockResolvedValue({ items: [profile], pagination })
  vi.mocked(technicianApi.get).mockResolvedValue(profile)
  vi.mocked(technicianApi.me).mockResolvedValue({ ...profile, can_manage: false })
  vi.mocked(technicianApi.eligibleMembers).mockResolvedValue({
    items: [{ id: 'tech-1', name: profile.name, email: profile.email }],
    pagination,
  })
  vi.mocked(technicianApi.availability).mockResolvedValue(availability)
  vi.mocked(technicianApi.create).mockResolvedValue(profile)
  vi.mocked(technicianApi.updateHours).mockResolvedValue(availability)
})
describe('technician pages', () => {
  it('lists profiles and allows administrators to configure them', async () => {
    renderPage()
    expect(await screen.findByText(profile.name)).toBeVisible()
    expect(screen.getByRole('link', { name: copy.create })).toHaveAttribute('href', base + '/new')
  })
  it('creates a profile for an existing team membership', async () => {
    renderPage(base + '/new')
    await userEvent.selectOptions(
      await screen.findByRole('combobox', { name: copy.chooseMember }),
      'tech-1',
    )
    await userEvent.type(screen.getByRole('textbox', { name: copy.specialization }), 'Heating')
    await userEvent.type(screen.getByRole('textbox', { name: copy.skills }), 'Repair')
    await userEvent.click(screen.getByRole('button', { name: copy.create }))
    await waitFor(() =>
      expect(technicianApi.create).toHaveBeenCalledWith('company-1', {
        membership_id: 'tech-1',
        specialization: 'Heating',
        skills: ['Repair'],
        work_phone: null,
        timezone: 'Europe/Berlin',
      }),
    )
  })
  it('redirects technicians to their own read-only profile', async () => {
    renderPage(base + '/new', techWorkspace)
    expect(await screen.findByRole('heading', { name: profile.name })).toBeVisible()
    expect(technicianApi.me).toHaveBeenCalledWith('company-1', expect.any(AbortSignal))
    expect(technicianApi.eligibleMembers).not.toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: copy.deactivate })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: copy.edit })).not.toBeInTheDocument()
  })
  it('keeps dispatcher profile and availability controls read-only', async () => {
    vi.mocked(technicianApi.get).mockResolvedValue({ ...profile, email: null, can_manage: false })
    renderPage(base + '/profile-1', { ...workspace, roles: ['dispatcher'] })
    expect(await screen.findByRole('heading', { name: profile.name })).toBeVisible()
    expect(await screen.findByText('08:00–12:00')).toBeVisible()
    expect(screen.queryByRole('button', { name: copy.addPeriod })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: copy.saveHours })).not.toBeInTheDocument()
    expect(screen.queryByText(profile.email ?? '')).not.toBeInTheDocument()
  })
  it('saves weekly working hours without timezone conversion', async () => {
    renderPage(base + '/profile-1')
    await userEvent.click(await screen.findByRole('button', { name: copy.addWindow }))
    const days = screen.getAllByRole('combobox', { name: copy.day })
    const secondDay = days[1]
    if (!secondDay) throw new Error('Second time window missing')
    await userEvent.selectOptions(secondDay, '2')
    await userEvent.click(screen.getByRole('button', { name: copy.saveHours }))
    await waitFor(() =>
      expect(technicianApi.updateHours).toHaveBeenCalledWith('company-1', profile.id, [
        { weekday: 1, starts_at: '08:00', ends_at: '12:00' },
        { weekday: 2, starts_at: '08:00', ends_at: '17:00' },
      ]),
    )
  })
  it('submits local unavailability times exactly as entered', async () => {
    vi.mocked(technicianApi.createPeriod).mockResolvedValue({
      id: 'period-1',
      timezone: 'Europe/Berlin',
      kind: 'leave',
      starts_at: '2026-12-24T00:00',
      ends_at: '2026-12-28T00:00',
      reason: null,
      status: 'active',
      cancelled_at: null,
      created_at: null,
      updated_at: null,
    })
    renderPage(base + '/profile-1')
    await userEvent.click(await screen.findByRole('button', { name: copy.addPeriod }))
    await userEvent.selectOptions(screen.getByRole('combobox', { name: copy.kind }), 'leave')
    fireEvent.change(screen.getByLabelText(copy.startsAt), {
      target: { value: '2026-12-24T00:00' },
    })
    fireEvent.change(screen.getByLabelText(copy.endsAt), { target: { value: '2026-12-28T00:00' } })
    await userEvent.click(screen.getByRole('button', { name: copy.savePeriod }))
    await waitFor(() =>
      expect(technicianApi.createPeriod).toHaveBeenCalledWith('company-1', profile.id, {
        kind: 'leave',
        starts_at: '2026-12-24T00:00',
        ends_at: '2026-12-28T00:00',
        reason: null,
      }),
    )
  })
})
