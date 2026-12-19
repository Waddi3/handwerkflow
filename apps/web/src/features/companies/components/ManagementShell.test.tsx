import { ClipboardCheck } from 'lucide-react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { PreferencesProvider } from '@/app/providers/PreferencesProvider'
import { AuthContext } from '@/features/auth/context/AuthContext'
import { deCompanies as copy } from '@/i18n/locales/de/companies'

import { ManagementShell } from './ManagementShell'

function mount() {
  render(
    <PreferencesProvider>
      <AuthContext.Provider
        value={{
          session: {
            status: 'authenticated',
            user: {
              id: 'u',
              first_name: 'Example',
              last_name: 'User',
              full_name: 'Example User',
              email: 'user@example.test',
              email_verified: true,
              is_super_admin: false,
              has_password: true,
              google_linked: false,
            },
          },
          login: vi.fn(),
          register: vi.fn(),
          logout: vi.fn(),
          refresh: vi.fn(),
        }}
      >
        <MemoryRouter initialEntries={['/app']}>
          <Routes>
            <Route
              element={
                <ManagementShell
                  context="Nordwerk"
                  nav={[{ to: '/orders', label: 'Aufträge', icon: ClipboardCheck }]}
                >
                  <Outlet />
                </ManagementShell>
              }
            >
              <Route path="/app" element={<h1>Overview page</h1>} />
              <Route path="/orders" element={<h1>Orders page</h1>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    </PreferencesProvider>,
  )
}

beforeEach(() => localStorage.clear())

describe('compact management navigation', () => {
  it('lets keyboard users bypass the management navigation', async () => {
    mount()
    await userEvent.tab()
    expect(screen.getByRole('link', { name: 'Zum Hauptinhalt springen' })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    expect(screen.getByRole('main')).toHaveFocus()
  })

  it('opens the menu and restores focus when dismissed with Escape', async () => {
    mount()
    const toggle = screen.getByRole('button', { name: copy.openNavigation })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    await userEvent.tab()
    expect(screen.getByRole('link', { name: 'Aufträge' })).toHaveFocus()
    await userEvent.keyboard('{Escape}')
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(toggle).toHaveFocus()
  })

  it('closes the menu after selecting a workspace destination', async () => {
    mount()
    const toggle = screen.getByRole('button', { name: copy.openNavigation })
    await userEvent.click(toggle)
    await userEvent.click(screen.getByRole('link', { name: 'Aufträge' }))
    expect(screen.getByRole('heading', { name: 'Orders page' })).toBeVisible()
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
  })

  it('shows the safe coming-soon app entry in the sidebar', () => {
    mount()
    expect(screen.getByRole('button', { name: 'App herunterladen' })).toBeDisabled()
    expect(screen.getByText('Bald verfügbar')).toBeVisible()
  })
})
