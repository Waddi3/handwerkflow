import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { PreferencesProvider } from '@/app/providers/PreferencesProvider'
import { AuthContext } from '@/features/auth/context/AuthContext'
import type { AuthUser } from '@/features/auth/types/auth'
import type { Workspace } from '@/features/companies/types/companies'
import { deCustomers as copy } from '@/i18n/locales/de/customers'

import { customerApi } from '../api/customerApi'
import { CustomerAccessGate } from '../components/CustomerAccessGate'
import type { Customer, CustomerAddress } from '../types/customers'
import CustomerAddressFormPage from './CustomerAddressFormPage'
import CustomerDetailPage from './CustomerDetailPage'
import CustomerFormPage from './CustomerFormPage'
import CustomerListPage from './CustomerListPage'

vi.mock('../api/customerApi', () => ({
  customerApi: {
    listCustomers: vi.fn(),
    getCustomer: vi.fn(),
    createCustomer: vi.fn(),
    updateCustomer: vi.fn(),
    archiveCustomer: vi.fn(),
    restoreCustomer: vi.fn(),
    listAddresses: vi.fn(),
    getAddress: vi.fn(),
    createAddress: vi.fn(),
    updateAddress: vi.fn(),
    archiveAddress: vi.fn(),
    restoreAddress: vi.fn(),
  },
}))

const account: AuthUser = {
  id: 'user-id',
  first_name: 'Max',
  last_name: 'Mustermann',
  full_name: 'Max Mustermann',
  email: 'admin@example.com',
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
const person: Customer = {
  id: 'customer-1',
  type: 'individual',
  display_name: 'Anna Beispiel',
  first_name: 'Anna',
  last_name: 'Beispiel',
  business_name: null,
  email: 'anna@example.com',
  phone: null,
  status: 'active',
  archived_at: null,
}
const site: CustomerAddress = {
  id: 'address-1',
  label: 'Werkstatt',
  street: 'Musterstraße',
  house_number: '10',
  postal_code: '20095',
  city: 'Hamburg',
  country_code: 'DE',
  status: 'active',
  archived_at: null,
}
const base = '/app/workspaces/company-1/customers'
const detail = `${base}/customer-1`
const pagination = { current_page: 1, last_page: 1, per_page: 20, total: 1 }

function renderCustomers(path = base, context = workspace) {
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
              <Route element={<CustomerAccessGate />}>
                <Route path="customers" element={<CustomerListPage />} />
                <Route path="customers/new" element={<CustomerFormPage />} />
                <Route path="customers/:customerId" element={<CustomerDetailPage />} />
                <Route path="customers/:customerId/edit" element={<CustomerFormPage />} />
                <Route
                  path="customers/:customerId/addresses/new"
                  element={<CustomerAddressFormPage />}
                />
                <Route
                  path="customers/:customerId/addresses/:addressId/edit"
                  element={<CustomerAddressFormPage />}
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
  vi.mocked(customerApi.listCustomers)
    .mockReset()
    .mockResolvedValue({ items: [person], pagination })
  vi.mocked(customerApi.getCustomer).mockReset().mockResolvedValue(person)
  vi.mocked(customerApi.listAddresses)
    .mockReset()
    .mockResolvedValue({ items: [site], pagination })
  vi.mocked(customerApi.getAddress).mockReset().mockResolvedValue(site)
  vi.mocked(customerApi.createCustomer).mockReset()
  vi.mocked(customerApi.updateCustomer).mockReset()
  vi.mocked(customerApi.archiveCustomer).mockReset()
  vi.mocked(customerApi.restoreCustomer).mockReset()
  vi.mocked(customerApi.createAddress).mockReset()
  vi.mocked(customerApi.updateAddress).mockReset()
  vi.mocked(customerApi.archiveAddress).mockReset()
  vi.mocked(customerApi.restoreAddress).mockReset()
})

describe('customer management pages', () => {
  it('loads customer records, supports search and includes scoped detail links', async () => {
    renderCustomers()
    expect(await screen.findByText(person.display_name)).toBeVisible()
    expect(
      screen.getByRole('link', { name: `${copy.view}: ${person.display_name}` }),
    ).toHaveAttribute('href', detail)
    await userEvent.type(screen.getByRole('searchbox', { name: copy.search }), 'Anna')
    await userEvent.selectOptions(screen.getByRole('combobox', { name: copy.type }), 'individual')
    await userEvent.click(screen.getByRole('button', { name: copy.applyFilters }))
    await waitFor(() =>
      expect(customerApi.listCustomers).toHaveBeenLastCalledWith(
        'company-1',
        { search: 'Anna', type: 'individual', status: 'active' },
        1,
        expect.any(AbortSignal),
      ),
    )
  })

  it('blocks technician directory access without requesting customer data', async () => {
    renderCustomers(base, { ...workspace, roles: ['technician'] })
    expect(await screen.findByText('Workspace overview')).toBeVisible()
    expect(customerApi.listCustomers).not.toHaveBeenCalled()
  })

  it('creates a business customer as dispatcher with optional person and contact fields', async () => {
    const business: Customer = {
      ...person,
      type: 'business',
      business_name: 'Beispiel GmbH',
      display_name: 'Beispiel GmbH',
      first_name: null,
      last_name: null,
      email: null,
    }
    vi.mocked(customerApi.createCustomer).mockResolvedValue(business)
    vi.mocked(customerApi.getCustomer).mockResolvedValue(business)
    renderCustomers(`${base}/new`, { ...workspace, roles: ['dispatcher'] })
    await userEvent.selectOptions(screen.getByRole('combobox', { name: copy.type }), 'business')
    await userEvent.type(screen.getByRole('textbox', { name: copy.businessName }), 'Beispiel GmbH')
    await userEvent.click(screen.getByRole('button', { name: copy.createCustomer }))
    await waitFor(() =>
      expect(customerApi.createCustomer).toHaveBeenCalledWith('company-1', {
        type: 'business',
        business_name: 'Beispiel GmbH',
        first_name: null,
        last_name: null,
        email: null,
        phone: null,
      }),
    )
    expect(await screen.findByRole('heading', { name: 'Beispiel GmbH' })).toBeVisible()
  })

  it('updates the individual profile and normalizes optional email', async () => {
    const updated = { ...person, email: 'new@example.com' }
    vi.mocked(customerApi.updateCustomer).mockResolvedValue(updated)
    vi.mocked(customerApi.getCustomer).mockResolvedValueOnce(person).mockResolvedValue(updated)
    renderCustomers(`${detail}/edit`)
    const email = await screen.findByRole('textbox', { name: copy.emailOptional })
    await userEvent.clear(email)
    await userEvent.type(email, 'NEW@EXAMPLE.COM')
    await userEvent.click(screen.getByRole('button', { name: copy.save }))
    await waitFor(() =>
      expect(customerApi.updateCustomer).toHaveBeenCalledWith('company-1', person.id, {
        type: 'individual',
        first_name: 'Anna',
        last_name: 'Beispiel',
        business_name: null,
        email: 'new@example.com',
        phone: null,
      }),
    )
    expect(await screen.findByRole('heading', { name: person.display_name })).toBeVisible()
  })

  it('shows dispatchers operational edit actions but no archive controls', async () => {
    renderCustomers(detail, { ...workspace, roles: ['dispatcher'] })
    expect(await screen.findByRole('link', { name: copy.editCustomer })).toBeVisible()
    expect(await screen.findByText(site.label ?? '')).toBeVisible()
    expect(screen.getByRole('link', { name: copy.createAddress })).toBeVisible()
    expect(screen.getByRole('link', { name: copy.editAddress })).toBeVisible()
    expect(screen.queryByRole('button', { name: copy.archiveCustomer })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: copy.archive })).not.toBeInTheDocument()
  })

  it('archives an active customer after confirmation and makes the profile read-only', async () => {
    const archived: Customer = {
      ...person,
      status: 'archived',
      archived_at: '2026-12-15T00:00:00Z',
    }
    vi.mocked(customerApi.archiveCustomer).mockResolvedValue(archived)
    vi.mocked(customerApi.getCustomer).mockResolvedValueOnce(person).mockResolvedValue(archived)
    vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
    renderCustomers(detail)
    const button = await screen.findByRole('button', { name: copy.archiveCustomer })
    await userEvent.click(button)
    expect(customerApi.archiveCustomer).not.toHaveBeenCalled()
    await userEvent.click(button)
    expect(await screen.findByText(copy.customerArchived)).toBeVisible()
    expect(await screen.findByRole('button', { name: copy.restoreCustomer })).toBeVisible()
    expect(screen.queryByRole('link', { name: copy.editCustomer })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: copy.createAddress })).not.toBeInTheDocument()
  })

  it('adds a service location to the selected customer', async () => {
    vi.mocked(customerApi.createAddress).mockResolvedValue(site)
    renderCustomers(`${detail}/addresses/new`)
    await userEvent.type(await screen.findByRole('textbox', { name: copy.street }), 'Musterstraße')
    await userEvent.type(screen.getByRole('textbox', { name: copy.postalCode }), '20095')
    await userEvent.type(screen.getByRole('textbox', { name: copy.city }), 'Hamburg')
    await userEvent.click(screen.getByRole('button', { name: copy.createAddress }))
    await waitFor(() =>
      expect(customerApi.createAddress).toHaveBeenCalledWith('company-1', person.id, {
        label: null,
        street: 'Musterstraße',
        house_number: null,
        postal_code: '20095',
        city: 'Hamburg',
        country_code: 'DE',
      }),
    )
    expect(await screen.findByRole('heading', { name: person.display_name })).toBeVisible()
  })

  it('does not render a service address edit form for an archived parent customer', async () => {
    vi.mocked(customerApi.getCustomer).mockResolvedValue({ ...person, status: 'archived' })
    renderCustomers(`${detail}/addresses/${site.id}/edit`)
    expect(await screen.findByText(copy.archivedReadOnly)).toBeVisible()
    expect(screen.queryByRole('button', { name: copy.save })).not.toBeInTheDocument()
  })

  it('archives a single address while preserving the active customer', async () => {
    vi.mocked(customerApi.archiveAddress).mockResolvedValue({ ...site, status: 'archived' })
    vi.mocked(customerApi.listAddresses)
      .mockResolvedValueOnce({ items: [site], pagination })
      .mockResolvedValue({ items: [], pagination: { ...pagination, total: 0 } })
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    renderCustomers(detail)
    await userEvent.click(await screen.findByRole('button', { name: copy.archive }))
    expect(await screen.findByText(copy.addressArchived)).toBeVisible()
    expect(customerApi.archiveAddress).toHaveBeenCalledWith('company-1', person.id, site.id)
    expect(customerApi.archiveCustomer).not.toHaveBeenCalled()
    expect(screen.getByRole('link', { name: copy.editCustomer })).toBeVisible()
  })
})
