import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { PreferencesProvider } from '@/app/providers/PreferencesProvider'

import { authApi } from '../api/authApi'
import { AuthContext } from '../context/AuthContext'
import type { AuthUser } from '../types/auth'

import ProfilePage from './ProfilePage'

vi.mock('../api/authApi', () => ({
  authApi: { startGoogleLink: vi.fn() },
}))

const account: AuthUser = {
  id: '01ARZ3NDEKTSV4RRFFQ69G5FAV',
  first_name: 'Max',
  last_name: 'Mustermann',
  full_name: 'Max Mustermann',
  email: 'max@example.com',
  email_verified: true,
  is_super_admin: false,
  has_password: true,
  google_linked: false,
}

function renderProfile(user: AuthUser, path = '/app/profile') {
  return render(
    <PreferencesProvider>
      <AuthContext.Provider
        value={{
          session: { status: 'authenticated', user },
          login: vi.fn(),
          register: vi.fn(),
          logout: vi.fn(),
          refresh: vi.fn(),
        }}
      >
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/app/profile" element={<ProfilePage />} />
            <Route path="/verify-email" element={<p>Verify entry</p>} />
            <Route path="/app" element={<p>App entry</p>} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    </PreferencesProvider>,
  )
}

beforeEach(() => {
  localStorage.clear()
  vi.mocked(authApi.startGoogleLink).mockReset()
})

describe('Google account linking', () => {
  it('requires the existing password before starting Google linking', async () => {
    vi.mocked(authApi.startGoogleLink).mockRejectedValue(new Error('Request rejected'))
    renderProfile(account)

    await userEvent.type(screen.getByLabelText('Aktuelles Passwort'), 'development-password')
    await userEvent.click(screen.getByRole('button', { name: 'Google-Konto verknüpfen' }))

    await waitFor(() =>
      expect(authApi.startGoogleLink).toHaveBeenCalledWith({
        password: 'development-password',
      }),
    )
    expect(await screen.findByRole('alert')).toBeVisible()
    expect(screen.getByLabelText('Aktuelles Passwort')).toHaveValue('')
  })

  it('displays a real linked status without a linking form', () => {
    renderProfile({ ...account, google_linked: true })

    expect(screen.getByText('Ihr Google-Konto ist verknüpft.')).toBeVisible()
    expect(
      screen.queryByRole('button', { name: 'Google-Konto verknüpfen' }),
    ).not.toBeInTheDocument()
  })

  it('does not trust a success query parameter on its own', () => {
    renderProfile(account, '/app/profile?oauth=linked')

    expect(screen.getByRole('alert')).toBeVisible()
    expect(screen.queryByText('Ihr Google-Konto ist verknüpft.')).not.toBeInTheDocument()
  })

  it('requires a verified account', async () => {
    renderProfile({ ...account, email_verified: false })

    expect(await screen.findByText('Verify entry')).toBeVisible()
  })
})
