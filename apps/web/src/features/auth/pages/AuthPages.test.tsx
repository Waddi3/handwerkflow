import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { PreferencesProvider } from '@/app/providers/PreferencesProvider'

import { authApi } from '../api/authApi'
import { PreferencesControls } from '../components/PreferencesControls'
import { AuthContext } from '../context/AuthContext'
import type { AuthContextValue } from '../context/AuthContext'
import type { AuthUser } from '../types/auth'

import ForgotPasswordPage from './ForgotPasswordPage'
import LoginPage from './LoginPage'
import RegisterPage from './RegisterPage'
import ResetPasswordPage from './ResetPasswordPage'
import VerifyEmailPage from './VerifyEmailPage'

vi.mock('../api/authApi', () => ({
  authApi: {
    forgotPassword: vi.fn(),
    resetPassword: vi.fn(),
    resendVerification: vi.fn(),
  },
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

function context(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    session: { status: 'guest', user: null },
    login: vi.fn().mockResolvedValue(account),
    register: vi.fn().mockResolvedValue(account),
    logout: vi.fn().mockResolvedValue(undefined),
    refresh: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  }
}

function renderPage(path: string, element: ReactNode, auth = context()) {
  const routePath = path.split(/[?#]/)[0] || '/'

  return render(
    <PreferencesProvider>
      <AuthContext.Provider value={auth}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path={routePath} element={element} />
            {routePath !== '/app' && <Route path="/app" element={<p>App entry</p>} />}
            {routePath !== '/verify-email' && (
              <Route path="/verify-email" element={<p>Verify entry</p>} />
            )}
            {routePath !== '/login' && <Route path="/login" element={<p>Login entry</p>} />}
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    </PreferencesProvider>,
  )
}

beforeEach(() => {
  localStorage.clear()
  vi.mocked(authApi.forgotPassword).mockReset().mockResolvedValue(undefined)
  vi.mocked(authApi.resetPassword).mockReset().mockResolvedValue(undefined)
  vi.mocked(authApi.resendVerification).mockReset().mockResolvedValue(undefined)
})

describe('authentication pages', () => {
  it('renders email login and the Google authentication action', () => {
    renderPage('/login', <LoginPage />)

    expect(screen.getByRole('heading', { name: 'Willkommen zurück' })).toBeVisible()
    expect(screen.getByRole('link', { name: 'Mit Google anmelden' })).toHaveAttribute(
      'href',
      '/auth/google/redirect',
    )
    expect(screen.getByLabelText('E-Mail-Adresse')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Anmelden' })).toBeVisible()
  })

  it('signs in and navigates to the account entry page', async () => {
    const auth = context()
    renderPage('/login', <LoginPage />, auth)

    fireEvent.change(screen.getByLabelText('E-Mail-Adresse'), { target: { value: account.email } })
    fireEvent.change(screen.getByLabelText('Passwort'), {
      target: { value: 'secure-password-123' },
    })

    await userEvent.click(screen.getByRole('button', { name: 'Anmelden' }))

    await waitFor(() =>
      expect(auth.login).toHaveBeenCalledWith({
        email: account.email,
        password: 'secure-password-123',
      }),
    )

    expect(await screen.findByText('App entry')).toBeVisible()
  })

  it('sends an unverified login to email verification', async () => {
    const auth = context({
      login: vi.fn().mockResolvedValue({ ...account, email_verified: false }),
    })
    renderPage('/login', <LoginPage />, auth)

    fireEvent.change(screen.getByLabelText('E-Mail-Adresse'), { target: { value: account.email } })
    fireEvent.change(screen.getByLabelText('Passwort'), {
      target: { value: 'secure-password-123' },
    })
    await userEvent.click(screen.getByRole('button', { name: 'Anmelden' }))

    expect(await screen.findByText('Verify entry')).toBeVisible()
  })

  it('rejects a mismatched registration password before the API call', async () => {
    const auth = context()
    renderPage('/register', <RegisterPage />, auth)

    fireEvent.change(screen.getByLabelText('Vorname'), { target: { value: 'Max' } })
    fireEvent.change(screen.getByLabelText('Nachname'), { target: { value: 'Mustermann' } })
    fireEvent.change(screen.getByLabelText('E-Mail-Adresse'), { target: { value: account.email } })
    fireEvent.change(screen.getByLabelText('Passwort'), {
      target: { value: 'secure-password-123' },
    })
    fireEvent.change(screen.getByLabelText('Passwort bestätigen'), {
      target: { value: 'different-password' },
    })

    await userEvent.click(screen.getByRole('button', { name: 'Registrieren' }))

    expect(screen.getByText('Die Passwörter stimmen nicht überein.')).toBeVisible()
    expect(auth.register).not.toHaveBeenCalled()
  })

  it('shows a generic password reset request confirmation', async () => {
    renderPage('/forgot-password', <ForgotPasswordPage />)

    fireEvent.change(screen.getByLabelText('E-Mail-Adresse'), { target: { value: account.email } })
    await userEvent.click(screen.getByRole('button', { name: 'Link zum Zurücksetzen senden' }))

    expect(
      await screen.findByText(
        'Falls ein geeignetes Konto besteht, erhalten Sie einen Link per E-Mail.',
      ),
    ).toBeVisible()
    expect(authApi.forgotPassword).toHaveBeenCalledWith({ email: account.email })
  })

  it('rejects reset pages without a reset token', () => {
    renderPage('/reset-password', <ResetPasswordPage />)

    expect(screen.getByRole('alert')).toHaveTextContent('Der Link ist ungültig oder abgelaufen.')
    expect(screen.queryByRole('button', { name: 'Passwort zurücksetzen' })).not.toBeInTheDocument()
  })

  it.each(['?', '#'])('resets a password using a %s credential link', async (separator) => {
    const token = 'a'.repeat(64)
    const email = 'max+security@example.com'
    const password = 'NewSecurePassword123!'
    const params = new URLSearchParams({ token, email })
    renderPage(`/reset-password${separator}${params.toString()}`, <ResetPasswordPage />)

    expect(screen.getByLabelText('E-Mail-Adresse')).toHaveValue(email)
    fireEvent.change(screen.getByLabelText('Passwort'), { target: { value: password } })
    fireEvent.change(screen.getByLabelText('Passwort bestätigen'), { target: { value: password } })
    await userEvent.click(screen.getByRole('button', { name: 'Passwort zurücksetzen' }))

    await waitFor(() =>
      expect(authApi.resetPassword).toHaveBeenCalledWith({
        email,
        token,
        password,
        password_confirmation: password,
      }),
    )
    expect(await screen.findByText('Login entry')).toBeVisible()
  })

  it('resends a verification email for an unverified account', async () => {
    const auth = context({
      session: { status: 'authenticated', user: { ...account, email_verified: false } },
    })

    renderPage('/verify-email', <VerifyEmailPage />, auth)

    await userEvent.click(screen.getByRole('button', { name: 'Bestätigungs-E-Mail erneut senden' }))

    expect(await screen.findByText('Die Bestätigungs-E-Mail wurde angefordert.')).toBeVisible()
    expect(authApi.resendVerification).toHaveBeenCalledOnce()
  })

  it('changes the interface language and appearance', async () => {
    renderPage(
      '/login',
      <>
        <PreferencesControls />
        <LoginPage />
      </>,
    )

    await userEvent.selectOptions(screen.getByLabelText('Sprache'), 'en')

    expect(screen.getByRole('heading', { name: 'Welcome back' })).toBeVisible()
    expect(document.documentElement.lang).toBe('en')

    await userEvent.selectOptions(screen.getByLabelText('Appearance'), 'dark')

    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(localStorage.getItem('handwerkflow.theme')).toBe('dark')
  })
})
