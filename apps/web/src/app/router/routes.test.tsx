import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { PreferencesProvider } from '@/app/providers/PreferencesProvider'
import { AuthContext } from '@/features/auth/context/AuthContext'
import type { AuthSession } from '@/features/auth/context/AuthContext'
import { deAuth } from '@/i18n/locales/de/auth'
import { deServiceRequests } from '@/i18n/locales/de/serviceRequests'
import { dePublicPortal } from '@/i18n/locales/de/publicPortal'

import { routes } from './routes'

vi.mock('@/features/service-requests/pages/PublicRequestPage', () => {
  throw new Error('Simulated lazy module failure (private diagnostic)')
})

function mount(path: string, session: AuthSession = { status: 'guest', user: null }) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(
    <PreferencesProvider>
      <AuthContext.Provider
        value={{ session, login: vi.fn(), register: vi.fn(), logout: vi.fn(), refresh: vi.fn() }}
      >
        <RouterProvider router={router} />
      </AuthContext.Provider>
    </PreferencesProvider>,
  )
}

beforeEach(() => localStorage.clear())

describe('production route composition', () => {
  it('opens the role picker for a guest', async () => {
    mount('/demo')
    expect(await screen.findByText('Rolle auswählen', {}, { timeout: 5000 })).toBeVisible()
  })

  it('loads the landing page', () => {
    mount('/')
    expect(screen.getByRole('heading', { name: dePublicPortal.heading })).toBeVisible()
  })

  it('routes a guest opening a protected report directly to the lazy login page', async () => {
    mount('/app/workspaces/c/work-reports/r')
    expect(
      await screen.findByRole('heading', { name: deAuth.loginTitle }, { timeout: 5000 }),
    ).toBeVisible()
  })

  it('lets keyboard users bypass the authentication header', async () => {
    mount('/login')
    await screen.findByRole('heading', { name: deAuth.loginTitle }, { timeout: 5000 })
    const skip = await screen.findByRole('link', { name: 'Zum Hauptinhalt springen' })
    await userEvent.tab()
    expect(skip).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    expect(screen.getByRole('main')).toHaveFocus()
  })

  it('keeps the verified-management gate before lazy workspace pages', async () => {
    mount('/app/workspaces/c/work-orders', {
      status: 'authenticated',
      user: {
        id: 'u',
        first_name: 'Example',
        last_name: 'User',
        full_name: 'Example User',
        email: 'user@example.test',
        email_verified: false,
        is_super_admin: false,
        has_password: true,
        google_linked: false,
      },
    })
    expect(
      await screen.findByRole('heading', { name: deAuth.verifyTitle }, { timeout: 5000 }),
    ).toBeVisible()
  })

  it('renders the public tracking form without authentication', async () => {
    mount('/track')
    expect(
      await screen.findByRole(
        'heading',
        { name: deServiceRequests.trackingTitle },
        { timeout: 5000 },
      ),
    ).toBeVisible()
  })

  it('skips the public header without replacing the tracking fragment', async () => {
    const previousUrl = window.location.href
    window.history.replaceState(null, '', '#synthetic-tracking-fragment')
    try {
      mount('/track#synthetic-tracking-fragment')
      const skip = await screen.findByRole('link', { name: 'Zum Hauptinhalt springen' })
      await userEvent.click(skip)
      expect(screen.getByRole('main')).toHaveFocus()
      expect(window.location.hash).toBe('#synthetic-tracking-fragment')
    } finally {
      window.history.replaceState(null, '', previousUrl)
    }
  })

  it('catches a failed lazy module and offers explicit recovery without leaking the diagnostic', async () => {
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      mount('/request/example-company')
      expect(
        await screen.findByRole(
          'heading',
          { name: 'Diese Seite konnte nicht geladen werden' },
          { timeout: 5000 },
        ),
      ).toBeVisible()
      expect(screen.getByRole('button', { name: 'Seite neu laden' })).toBeVisible()
      expect(screen.queryByText(/private diagnostic/)).not.toBeInTheDocument()
    } finally {
      errorLog.mockRestore()
    }
  })

  it('shows the designed 404 for an unknown route', () => {
    mount('/not-a-route')
    expect(screen.getByRole('heading', { name: 'Seite nicht gefunden' })).toBeVisible()
  })
})
