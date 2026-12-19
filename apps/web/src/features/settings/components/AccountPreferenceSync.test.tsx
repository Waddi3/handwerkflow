import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { PreferencesProvider } from '@/app/providers/PreferencesProvider'
import { PreferencesControls } from '@/features/auth/components/PreferencesControls'
import { AuthContext } from '@/features/auth/context/AuthContext'
import type { AuthSession } from '@/features/auth/context/AuthContext'
import type { AuthUser } from '@/features/auth/types/auth'

import { AccountPreferenceSync } from './AccountPreferenceSync'

const user: AuthUser = {
  id: 'u',
  first_name: 'Max',
  last_name: 'Muster',
  full_name: 'Max Muster',
  email: 'max@example.test',
  email_verified: true,
  is_super_admin: false,
  has_password: true,
  google_linked: false,
  preferences: { locale: 'de', theme: 'light' },
}

function tree(session: AuthSession) {
  return (
    <PreferencesProvider>
      <AuthContext.Provider
        value={{ session, login: vi.fn(), register: vi.fn(), logout: vi.fn(), refresh: vi.fn() }}
      >
        <AccountPreferenceSync />
        <PreferencesControls />
      </AuthContext.Provider>
    </PreferencesProvider>
  )
}

beforeEach(() => localStorage.clear())

describe('account preference synchronization', () => {
  it('preserves local overrides across an unrelated profile refresh and restores saved values on sign-in', async () => {
    const { rerender } = render(tree({ status: 'authenticated', user }))
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Sprache' }), 'en')
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Appearance' }), 'dark')
    expect(document.documentElement.lang).toBe('en')
    expect(document.documentElement).toHaveClass('dark')

    rerender(tree({ status: 'authenticated', user: { ...user, first_name: 'Alex' } }))
    expect(document.documentElement.lang).toBe('en')
    expect(document.documentElement).toHaveClass('dark')

    rerender(tree({ status: 'guest', user: null }))
    rerender(tree({ status: 'authenticated', user }))
    await waitFor(() => expect(document.documentElement.lang).toBe('de'))
    expect(document.documentElement).not.toHaveClass('dark')
  })

  it('applies changed saved preferences for the current account', async () => {
    const { rerender } = render(tree({ status: 'authenticated', user }))
    rerender(
      tree({
        status: 'authenticated',
        user: { ...user, preferences: { locale: 'en', theme: 'dark' } },
      }),
    )
    await waitFor(() => expect(document.documentElement.lang).toBe('en'))
    expect(document.documentElement).toHaveClass('dark')
  })
})
