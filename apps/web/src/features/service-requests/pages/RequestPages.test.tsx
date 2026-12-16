import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { PreferencesProvider } from '@/app/providers/PreferencesProvider'
import { AuthContext } from '@/features/auth/context/AuthContext'
import type { AuthUser } from '@/features/auth/types/auth'
import type { Workspace } from '@/features/companies/types/companies'
import { customerApi } from '@/features/customers/api/customerApi'
import type { Customer, CustomerAddress } from '@/features/customers/types/customers'
import { deServiceRequests as copy } from '@/i18n/locales/de/serviceRequests'

import { serviceRequestApi } from '../api/serviceRequestApi'
import { RequestAccessGate } from '../components/RequestAccessGate'
import type { RequestDetails } from '../types/serviceRequests'
import RequestDetailPage from './RequestDetailPage'
import RequestFormPage from './RequestFormPage'
import RequestListPage from './RequestListPage'

vi.mock('../api/serviceRequestApi', () => ({
  serviceRequestApi: {
    list: vi.fn(),
    get: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    transition: vi.fn(),
  },
}))

vi.mock('@/features/customers/api/customerApi', () => ({
  customerApi: {
    listCustomers: vi.fn(),
    listAddresses: vi.fn(),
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
const customer: Customer = {
  id: 'customer-1',
  type: 'individual',
  display_name: 'Anna Beispiel',
  first_name: 'Anna',
  last_name: 'Beispiel',
  business_name: null,
  email: 'anna@example.test',
  phone: null,
  status: 'active',
  archived_at: null,
}
const address: CustomerAddress = {
  id: 'location-1',
  label: 'Wohnung',
  street: 'Musterstraße',
  house_number: '10',
  postal_code: '20095',
  city: 'Hamburg',
  country_code: 'DE',
  status: 'active',
  archived_at: null,
}
const record: RequestDetails = {
  id: 'request-1',
  reference: 'REFERENCE',
  source: 'internal',
  status: 'new',
  held_from_status: null,
  subject: 'Heizung reparieren',
  description: 'Heizung funktioniert nicht.',
  contact_name: customer.display_name,
  email: customer.email,
  phone: null,
  street: address.street,
  house_number: address.house_number,
  city: address.city,
  postal_code: address.postal_code,
  country_code: address.country_code,
  customer_id: customer.id,
  customer_address_id: address.id,
  created_at: '2026-12-16T00:00:00Z',
  updated_at: '2026-12-16T00:00:00Z',
  editable: true,
  available_actions: ['review', 'cancel'],
  history: [
    {
      action: 'create',
      from_status: null,
      to_status: 'new',
      reason: null,
      actor_id: account.id,
      expected_resume_date: null,
      created_at: '2026-12-16T00:00:00Z',
    },
  ],
}
const base = '/app/workspaces/company-1/service-requests'
const detail = `${base}/request-1`
const pagination = { current_page: 1, last_page: 1, per_page: 20, total: 1 }

function renderRequests(path = base, context = workspace) {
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
              <Route element={<RequestAccessGate />}>
                <Route path="service-requests" element={<RequestListPage />} />
                <Route path="service-requests/new" element={<RequestFormPage />} />
                <Route path="service-requests/:requestId" element={<RequestDetailPage />} />
                <Route path="service-requests/:requestId/edit" element={<RequestFormPage />} />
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
  vi.mocked(serviceRequestApi.list)
    .mockReset()
    .mockResolvedValue({ items: [record], pagination })
  vi.mocked(serviceRequestApi.get).mockReset().mockResolvedValue(record)
  vi.mocked(serviceRequestApi.create).mockReset().mockResolvedValue(record)
  vi.mocked(serviceRequestApi.update).mockReset().mockResolvedValue(record)
  vi.mocked(serviceRequestApi.transition).mockReset().mockResolvedValue(record)
  vi.mocked(customerApi.listCustomers)
    .mockReset()
    .mockResolvedValue({ items: [customer], pagination })
  vi.mocked(customerApi.listAddresses)
    .mockReset()
    .mockResolvedValue({ items: [address], pagination })
})

describe('internal service request pages', () => {
  it('lists requests and links the company-scoped public form, supports filters', async () => {
    renderRequests()
    expect(await screen.findByText(record.subject)).toBeVisible()
    expect(screen.getByRole('link', { name: copy.publicForm })).toHaveAttribute(
      'href',
      '/request/nordwerk',
    )
    expect(screen.getByRole('link', { name: `${copy.view}: ${record.subject}` })).toHaveAttribute(
      'href',
      detail,
    )
    await userEvent.type(screen.getByRole('searchbox', { name: copy.search }), 'Heizung')
    await userEvent.selectOptions(screen.getByRole('combobox', { name: copy.status }), 'new')
    await userEvent.selectOptions(screen.getByRole('combobox', { name: copy.source }), 'public')
    await userEvent.click(screen.getByRole('button', { name: copy.applyFilters }))
    await waitFor(() =>
      expect(serviceRequestApi.list).toHaveBeenLastCalledWith(
        'company-1',
        { search: 'Heizung', status: 'new', source: 'public' },
        1,
        expect.any(AbortSignal),
      ),
    )
  })

  it('denies a technician the directory without fetching private records', async () => {
    renderRequests(base, { ...workspace, roles: ['technician'] })
    expect(await screen.findByText('Workspace overview')).toBeVisible()
    expect(serviceRequestApi.list).not.toHaveBeenCalled()
  })

  it('creates a dispatcher request with an active customer and selected location', async () => {
    renderRequests(`${base}/new`, { ...workspace, roles: ['dispatcher'] })
    await userEvent.type(screen.getByRole('textbox', { name: copy.subject }), record.subject)
    await userEvent.type(
      screen.getByRole('textbox', { name: copy.description }),
      record.description,
    )
    await userEvent.selectOptions(
      await screen.findByRole('combobox', { name: copy.customer }),
      customer.id,
    )
    await userEvent.selectOptions(
      await screen.findByRole('combobox', { name: copy.location }),
      address.id,
    )
    await userEvent.click(screen.getByRole('button', { name: copy.create }))
    await waitFor(() =>
      expect(serviceRequestApi.create).toHaveBeenCalledWith('company-1', {
        subject: record.subject,
        description: record.description,
        customer_id: customer.id,
        customer_address_id: address.id,
      }),
    )
    expect(await screen.findByRole('heading', { name: record.subject })).toBeVisible()
  })

  it('requires a linked customer before acceptance and permits linking a public request', async () => {
    const unlinked: RequestDetails = {
      ...record,
      source: 'public',
      status: 'under_review',
      customer_id: null,
      customer_address_id: null,
      available_actions: ['reject', 'hold', 'cancel'],
    }
    vi.mocked(serviceRequestApi.get)
      .mockResolvedValueOnce(unlinked)
      .mockResolvedValueOnce(unlinked)
      .mockResolvedValue(record)
    renderRequests(detail)
    expect(await screen.findByText(copy.linkRequired)).toBeVisible()
    expect(screen.queryByRole('option', { name: copy.actions.accept })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('link', { name: copy.linkCustomer }))
    await userEvent.selectOptions(
      await screen.findByRole('combobox', { name: copy.customer }),
      customer.id,
    )
    await userEvent.selectOptions(
      await screen.findByRole('combobox', { name: copy.location }),
      address.id,
    )
    await userEvent.click(screen.getByRole('button', { name: copy.save }))
    await waitFor(() =>
      expect(serviceRequestApi.update).toHaveBeenCalledWith('company-1', record.id, {
        subject: record.subject,
        description: record.description,
        customer_id: customer.id,
        customer_address_id: address.id,
      }),
    )
  })

  it('applies a review transition and reflects the refreshed status', async () => {
    const reviewed: RequestDetails = {
      ...record,
      status: 'under_review',
      available_actions: ['accept', 'reject', 'hold', 'cancel'],
    }
    vi.mocked(serviceRequestApi.get).mockResolvedValueOnce(record).mockResolvedValue(reviewed)
    renderRequests(detail)
    await userEvent.selectOptions(
      await screen.findByRole('combobox', { name: copy.selectAction }),
      'review',
    )
    await userEvent.click(
      screen.getByRole('button', { name: `${copy.confirmAction}: ${copy.actions.review}` }),
    )
    expect(await screen.findByText(copy.changed)).toBeVisible()
    expect(serviceRequestApi.transition).toHaveBeenCalledWith('company-1', record.id, 'review', {
      reason: null,
    })
    expect(await screen.findByRole('option', { name: copy.actions.accept })).toBeInTheDocument()
  })

  it('requires a reason and sends the expected resume date when holding a request', async () => {
    const accepted: RequestDetails = {
      ...record,
      status: 'accepted',
      editable: false,
      available_actions: ['hold', 'cancel'],
    }
    const paused: RequestDetails = {
      ...accepted,
      status: 'on_hold',
      held_from_status: 'accepted',
      available_actions: ['resume', 'cancel'],
    }
    vi.mocked(serviceRequestApi.get).mockResolvedValueOnce(accepted).mockResolvedValue(paused)
    renderRequests(detail)
    await userEvent.selectOptions(
      await screen.findByRole('combobox', { name: copy.selectAction }),
      'hold',
    )
    const confirm = screen.getByRole('button', {
      name: `${copy.confirmAction}: ${copy.actions.hold}`,
    })
    expect(screen.getByRole('textbox', { name: copy.reason })).toBeRequired()
    await userEvent.click(confirm)
    expect(serviceRequestApi.transition).not.toHaveBeenCalled()
    await userEvent.type(screen.getByRole('textbox', { name: copy.reason }), 'Material fehlt')
    await userEvent.type(screen.getByLabelText(copy.expectedResume), '2027-01-01')
    await userEvent.click(confirm)
    await waitFor(() =>
      expect(serviceRequestApi.transition).toHaveBeenCalledWith('company-1', record.id, 'hold', {
        reason: 'Material fehlt',
        expected_resume_date: '2027-01-01',
      }),
    )
    expect(await screen.findByRole('option', { name: copy.actions.resume })).toBeInTheDocument()
  })

  it('does not render editing or status action controls for a terminal record', async () => {
    vi.mocked(serviceRequestApi.get).mockResolvedValue({
      ...record,
      status: 'rejected',
      editable: false,
      available_actions: [],
    })
    renderRequests(detail)
    expect(await screen.findByText(copy.noActions)).toBeVisible()
    expect(screen.queryByRole('link', { name: copy.edit })).not.toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: copy.selectAction })).not.toBeInTheDocument()
  })
})
