import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { PreferencesProvider } from '@/app/providers/PreferencesProvider'
import { AuthContext } from '@/features/auth/context/AuthContext'
import type { AuthUser } from '@/features/auth/types/auth'
import type { WorkspaceContext } from '@/features/companies/types/companies'
import { deAuth } from '@/i18n/locales/de/auth'
import { deCompanies } from '@/i18n/locales/de/companies'
import { deSettings } from '@/i18n/locales/de/settings'

import { settingsApi } from '../api/settingsApi'
import { AccountPreferenceSync } from '../components/AccountPreferenceSync'
import CompanySettingsPage from './CompanySettingsPage'
import PersonalSettingsPage from './PersonalSettingsPage'

vi.mock('../api/settingsApi', () => ({
  settingsApi: {
    getCompany: vi.fn(),
    updateCompany: vi.fn(),
    updateProfile: vi.fn(),
    updatePreferences: vi.fn(),
  },
}))

const account: AuthUser = {
  id: 'u',
  first_name: 'Max',
  last_name: 'Muster',
  full_name: 'Max Muster',
  email: 'max@example.test',
  email_verified: true,
  is_super_admin: false,
  has_password: true,
  google_linked: false,
}
const company = {
  id: 'c',
  slug: 'nordwerk',
  name: 'Nordwerk',
  email: 'office@example.test',
  phone: null,
  street: 'Hauptstraße',
  house_number: '1',
  postal_code: '10115',
  city: 'Berlin',
  country_code: 'DE',
}
const nameChanged = vi.fn()
const workspace: WorkspaceContext = {
  company: { id: company.id, name: company.name, slug: company.slug },
  membership_id: 'm',
  roles: ['company_admin'],
  onCompanyNameChanged: nameChanged,
}
const refresh = vi.fn()

function mount(path: string, user = account, context = workspace) {
  return render(
    <PreferencesProvider>
      <AuthContext.Provider
        value={{
          session: { status: 'authenticated', user },
          login: vi.fn(),
          register: vi.fn(),
          logout: vi.fn(),
          refresh,
        }}
      >
        <AccountPreferenceSync />
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/app/settings" element={<PersonalSettingsPage />} />
            <Route path="/verify-email" element={<p>Verify entry</p>} />
            <Route path="/app/workspaces/:companyId" element={<Outlet context={context} />}>
              <Route index element={<p>Workspace entry</p>} />
              <Route path="settings" element={<CompanySettingsPage />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    </PreferencesProvider>,
  )
}

beforeEach(() => {
  localStorage.clear()
  refresh.mockReset().mockResolvedValue(undefined)
  nameChanged.mockReset()
  vi.mocked(settingsApi.getCompany).mockReset().mockResolvedValue(company)
  vi.mocked(settingsApi.updateCompany)
    .mockReset()
    .mockResolvedValue({ ...company, name: 'New company' })
  vi.mocked(settingsApi.updateProfile).mockReset().mockResolvedValue(account)
  vi.mocked(settingsApi.updatePreferences).mockReset().mockResolvedValue(account)
})

describe('settings pages', () => {
  it('does not request company settings for a dispatcher', async () => {
    mount('/app/workspaces/c/settings', account, { ...workspace, roles: ['dispatcher'] })
    expect(await screen.findByText('Workspace entry')).toBeVisible()
    expect(settingsApi.getCompany).not.toHaveBeenCalled()
  })
  it('loads and updates company details without submitting slug or credentials', async () => {
    mount('/app/workspaces/c/settings')
    const name = await screen.findByLabelText(deCompanies.companyName)
    expect(screen.getByLabelText(deCompanies.slug)).toHaveAttribute('readonly')
    await userEvent.clear(name)
    await userEvent.type(name, 'New company')
    await userEvent.click(screen.getByRole('button', { name: deCompanies.save }))
    await waitFor(() => expect(nameChanged).toHaveBeenCalledWith('New company'))
    expect(settingsApi.updateCompany).toHaveBeenCalledWith('c', {
      name: 'New company',
      email: company.email,
      phone: null,
      street: company.street,
      house_number: company.house_number,
      postal_code: company.postal_code,
      city: company.city,
      country_code: company.country_code,
    })
    expect(await screen.findByText(deSettings.saved)).toBeVisible()
  })
  it('requires a verified personal account', async () => {
    mount('/app/settings', { ...account, email_verified: false })
    expect(await screen.findByText('Verify entry')).toBeVisible()
  })
  it('updates only the name and refreshes the authenticated user', async () => {
    mount('/app/settings')
    expect(screen.getByLabelText(deAuth.email)).toHaveAttribute('readonly')
    const name = screen.getByLabelText(deAuth.firstName)
    await userEvent.clear(name)
    await userEvent.type(name, 'Anna')
    await userEvent.click(screen.getByRole('button', { name: deSettings.saveProfile }))
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1))
    expect(settingsApi.updateProfile).toHaveBeenCalledWith({
      first_name: 'Anna',
      last_name: 'Muster',
    })
    expect(settingsApi.updatePreferences).not.toHaveBeenCalled()
  })
  it('allows an account without a family name to update its first name', async () => {
    mount('/app/settings', { ...account, last_name: '', google_linked: true, has_password: false })
    const name = screen.getByLabelText(deAuth.firstName)
    expect(screen.getByLabelText(deAuth.lastName)).not.toBeRequired()
    await userEvent.clear(name)
    await userEvent.type(name, 'Alex')
    await userEvent.click(screen.getByRole('button', { name: deSettings.saveProfile }))
    await waitFor(() =>
      expect(settingsApi.updateProfile).toHaveBeenCalledWith({
        first_name: 'Alex',
        last_name: '',
      }),
    )
  })
  it('saves explicit account preferences and refreshes the session', async () => {
    mount('/app/settings')
    await userEvent.selectOptions(screen.getByLabelText(deAuth.language), 'en')
    await userEvent.selectOptions(screen.getByLabelText(deAuth.appearance), 'dark')
    await userEvent.click(screen.getByRole('button', { name: deSettings.savePreferences }))
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1))
    expect(settingsApi.updatePreferences).toHaveBeenCalledWith({ locale: 'en', theme: 'dark' })
    await waitFor(() => expect(document.documentElement.lang).toBe('en'))
    expect(document.documentElement).toHaveClass('dark')
  })
  it('restores saved preferences when a verified account is loaded', async () => {
    mount('/app/settings', { ...account, preferences: { locale: 'en', theme: 'dark' } })
    expect(await screen.findByRole('heading', { name: 'Personal settings' })).toBeVisible()
    await waitFor(() => expect(document.documentElement).toHaveClass('dark'))
    expect(document.documentElement.lang).toBe('en')
  })
  it('preserves device preferences for an account with unset preferences', async () => {
    localStorage.setItem('handwerkflow.locale', 'en')
    localStorage.setItem('handwerkflow.theme', 'dark')
    mount('/app/settings', { ...account, preferences: { locale: null, theme: null } })
    expect(await screen.findByRole('heading', { name: 'Personal settings' })).toBeVisible()
    expect(document.documentElement).toHaveClass('dark')
  })
})
