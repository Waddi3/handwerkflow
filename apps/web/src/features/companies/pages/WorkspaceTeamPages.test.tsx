import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { PreferencesProvider } from '@/app/providers/PreferencesProvider'
import { AuthContext } from '@/features/auth/context/AuthContext'
import type { AuthUser } from '@/features/auth/types/auth'
import { deCompanies as copy } from '@/i18n/locales/de/companies'

import { teamApi } from '../api/teamApi'
import type { Workspace } from '../types/companies'
import type { CompanyMember } from '../types/team'
import WorkspaceMemberPage from './WorkspaceMemberPage'
import WorkspaceTeamPage from './WorkspaceTeamPage'

vi.mock('../api/teamApi', () => ({
  teamApi: {
    listMembers: vi.fn(),
    getMember: vi.fn(),
    updateRoles: vi.fn(),
    deactivate: vi.fn(),
    reactivate: vi.fn(),
  },
}))

const account: AuthUser = {
  id: 'admin-user',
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
  membership_id: 'admin-member',
  company: { id: 'company-1', name: 'Nordwerk Service', slug: 'nordwerk' },
  roles: ['company_admin'],
}

const worker: CompanyMember = {
  id: 'worker-member',
  user: { id: 'worker-user', name: 'Anna Beispiel', email: 'anna@example.com' },
  status: 'active',
  roles: ['technician'],
}

const base = '/app/workspaces/company-1'

function renderTeam(path = `${base}/members`, context = workspace) {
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
            <Route path="/app" element={<p>Workspace picker</p>} />
            <Route path="/app/workspaces/:companyId" element={<Outlet context={context} />}>
              <Route index element={<p>Workspace overview</p>} />
              <Route path="members" element={<WorkspaceTeamPage />} />
              <Route path="members/:membershipId" element={<WorkspaceMemberPage />} />
              <Route path="invitations" element={<p>Invitation entry</p>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    </PreferencesProvider>,
  )
}

beforeEach(() => {
  localStorage.clear()
  vi.mocked(teamApi.listMembers)
    .mockReset()
    .mockResolvedValue({
      items: [worker],
      pagination: { current_page: 1, last_page: 1, per_page: 20, total: 1 },
    })
  vi.mocked(teamApi.getMember).mockReset().mockResolvedValue(worker)
  vi.mocked(teamApi.updateRoles).mockReset()
  vi.mocked(teamApi.deactivate).mockReset()
  vi.mocked(teamApi.reactivate).mockReset()
})

describe('workspace team management', () => {
  it('lists actual members and links to the invitation and scoped edit pages', async () => {
    renderTeam()
    expect(await screen.findByText(worker.user.name)).toBeVisible()
    expect(screen.getByText(worker.user.email)).toBeVisible()
    expect(screen.getByRole('link', { name: copy.inviteMember })).toHaveAttribute(
      'href',
      `${base}/invitations`,
    )
    await userEvent.click(
      screen.getByRole('link', { name: `${copy.manageMember}: ${worker.user.name}` }),
    )
    expect(await screen.findByRole('heading', { name: worker.user.name })).toBeVisible()
    expect(teamApi.getMember).toHaveBeenCalledWith('company-1', worker.id, expect.any(AbortSignal))
  })

  it('applies search and role filters through the API and resets them', async () => {
    renderTeam()
    await screen.findByText(worker.user.name)
    await userEvent.type(screen.getByRole('searchbox', { name: copy.searchMembers }), 'Anna')
    await userEvent.selectOptions(screen.getByRole('combobox', { name: copy.roles }), 'technician')
    await userEvent.click(screen.getByRole('button', { name: copy.applyFilters }))
    await waitFor(() =>
      expect(teamApi.listMembers).toHaveBeenLastCalledWith(
        'company-1',
        {
          search: 'Anna',
          status: '',
          role: 'technician',
        },
        1,
        expect.any(AbortSignal),
      ),
    )
    await userEvent.click(screen.getByRole('button', { name: copy.clearFilters }))
    await waitFor(() =>
      expect(teamApi.listMembers).toHaveBeenLastCalledWith(
        'company-1',
        {
          search: '',
          status: '',
          role: '',
        },
        1,
        expect.any(AbortSignal),
      ),
    )
  })

  it('does not request team data for a non-admin workspace member', async () => {
    renderTeam(`${base}/members`, { ...workspace, roles: ['technician'] })
    expect(await screen.findByText('Workspace overview')).toBeVisible()
    expect(teamApi.listMembers).not.toHaveBeenCalled()
  })

  it('replaces roles and reloads the member after saving', async () => {
    const updated: CompanyMember = { ...worker, roles: ['dispatcher', 'technician'] }
    vi.mocked(teamApi.updateRoles).mockResolvedValue(updated)
    vi.mocked(teamApi.getMember).mockResolvedValueOnce(worker).mockResolvedValue(updated)
    renderTeam(`${base}/members/${worker.id}`)
    await userEvent.click(await screen.findByRole('checkbox', { name: copy.roleNames.dispatcher }))
    await userEvent.click(screen.getByRole('button', { name: copy.saveRoles }))
    await waitFor(() =>
      expect(teamApi.updateRoles).toHaveBeenCalledWith('company-1', worker.id, [
        'technician',
        'dispatcher',
      ]),
    )
    expect(await screen.findByText(copy.rolesSaved)).toBeVisible()
    expect(await screen.findByRole('checkbox', { name: copy.roleNames.dispatcher })).toBeChecked()
  })

  it('prevents saving an empty role set', async () => {
    renderTeam(`${base}/members/${worker.id}`)
    await userEvent.click(await screen.findByRole('checkbox', { name: copy.roleNames.technician }))
    expect(screen.getByText(copy.roleRequired)).toBeVisible()
    expect(screen.getByRole('button', { name: copy.saveRoles })).toBeDisabled()
    expect(teamApi.updateRoles).not.toHaveBeenCalled()
  })

  it('requires confirmation before deactivating and keeps role information', async () => {
    const inactive: CompanyMember = { ...worker, status: 'inactive' }
    vi.mocked(teamApi.deactivate).mockResolvedValue(inactive)
    vi.mocked(teamApi.getMember).mockResolvedValueOnce(worker).mockResolvedValue(inactive)
    vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
    renderTeam(`${base}/members/${worker.id}`)
    const button = await screen.findByRole('button', { name: copy.deactivateMember })
    await userEvent.click(button)
    expect(teamApi.deactivate).not.toHaveBeenCalled()
    await userEvent.click(button)
    expect(await screen.findByText(copy.memberDeactivated)).toBeVisible()
    expect(teamApi.deactivate).toHaveBeenCalledWith('company-1', worker.id)
    expect(await screen.findByRole('button', { name: copy.reactivateMember })).toBeVisible()
    expect(screen.getByRole('checkbox', { name: copy.roleNames.technician })).toBeChecked()
  })

  it('reactivates an inactive membership', async () => {
    vi.mocked(teamApi.getMember)
      .mockResolvedValueOnce({ ...worker, status: 'inactive' })
      .mockResolvedValue(worker)
    vi.mocked(teamApi.reactivate).mockResolvedValue(worker)
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    renderTeam(`${base}/members/${worker.id}`)
    await userEvent.click(await screen.findByRole('button', { name: copy.reactivateMember }))
    expect(await screen.findByText(copy.memberReactivated)).toBeVisible()
    expect(teamApi.reactivate).toHaveBeenCalledWith('company-1', worker.id)
  })

  it('returns to the workspace picker after changing the current membership', async () => {
    const own: CompanyMember = {
      id: workspace.membership_id,
      user: { id: account.id, name: account.full_name, email: account.email },
      roles: ['company_admin'],
      status: 'active',
    }
    vi.mocked(teamApi.getMember).mockResolvedValue(own)
    vi.mocked(teamApi.updateRoles).mockResolvedValue({ ...own, roles: ['dispatcher'] })
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    renderTeam(`${base}/members/${own.id}`)
    await userEvent.click(await screen.findByRole('checkbox', { name: copy.roleNames.dispatcher }))
    await userEvent.click(screen.getByRole('checkbox', { name: copy.roleNames.company_admin }))
    await userEvent.click(screen.getByRole('button', { name: copy.saveRoles }))
    expect(await screen.findByText('Workspace picker')).toBeVisible()
  })
})
