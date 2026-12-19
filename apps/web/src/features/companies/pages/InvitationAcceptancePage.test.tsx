import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { PreferencesProvider } from '@/app/providers/PreferencesProvider'
import { AuthContext } from '@/features/auth/context/AuthContext'
import type { AuthContextValue } from '@/features/auth/context/AuthContext'
import type { AuthUser } from '@/features/auth/types/auth'

import { companyApi } from '../api/companyApi'
import { readPendingInvitation, rememberInvitation } from '../utils/pendingInvitation'
import InvitationAcceptancePage from './InvitationAcceptancePage'

vi.mock('../api/companyApi', () => ({
  companyApi: { acceptInvitation: vi.fn() },
}))

const token = 'a'.repeat(64)
const account: AuthUser = {
  id: 'user-id',
  first_name: 'Max',
  last_name: 'Mustermann',
  full_name: 'Max Mustermann',
  email: 'max@example.com',
  email_verified: true,
  is_super_admin: false,
  has_password: true,
  google_linked: false,
}

function renderInvitation(session: AuthContextValue['session'], path = '/invitations/accept') {
  return render(
    <PreferencesProvider>
      <AuthContext.Provider
        value={{
          session,
          login: vi.fn(),
          register: vi.fn(),
          logout: vi.fn(),
          refresh: vi.fn(),
        }}
      >
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/invitations/accept" element={<InvitationAcceptancePage />} />
            <Route path="/app/workspaces/:companyId" element={<p>Workspace entry</p>} />
            <Route path="/login" element={<p>Login entry</p>} />
            <Route path="/register" element={<p>Registration entry</p>} />
            <Route path="/verify-email" element={<p>Verification entry</p>} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    </PreferencesProvider>,
  )
}

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  vi.mocked(companyApi.acceptInvitation).mockReset()
})

describe('invitation acceptance', () => {
  it.each(['?', '#'])(
    'captures a %s invitation before sending a guest to sign in',
    async (separator) => {
      renderInvitation(
        { status: 'guest', user: null },
        `/invitations/accept${separator}token=${token}`,
      )
      const link = await screen.findByRole('link', { name: 'Anmelden' })
      expect(readPendingInvitation()).toBe(token)
      await userEvent.click(link)
      expect(await screen.findByText('Login entry')).toBeVisible()
      expect(readPendingInvitation()).toBe(token)
    },
  )

  it('does not let an unverified user accept a pending invitation', () => {
    rememberInvitation(token)
    renderInvitation({ status: 'authenticated', user: { ...account, email_verified: false } })
    expect(screen.getByRole('link', { name: 'E-Mail bestätigen' })).toHaveAttribute(
      'href',
      '/verify-email',
    )
    expect(screen.queryByRole('button', { name: 'Einladung annehmen' })).not.toBeInTheDocument()
    expect(companyApi.acceptInvitation).not.toHaveBeenCalled()
  })

  it('accepts an invitation for an authenticated verified account and clears the token', async () => {
    rememberInvitation(token)
    vi.mocked(companyApi.acceptInvitation).mockResolvedValue({
      membership_id: 'member-1',
      company: { id: 'company-1', name: 'Test', slug: 'test' },
      roles: ['technician'],
    })
    renderInvitation({ status: 'authenticated', user: account })
    await userEvent.click(screen.getByRole('button', { name: 'Einladung annehmen' }))
    await waitFor(() => expect(companyApi.acceptInvitation).toHaveBeenCalledWith(token))
    expect(await screen.findByText('Workspace entry')).toBeVisible()
    expect(readPendingInvitation()).toBeNull()
  })
})
