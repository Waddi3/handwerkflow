import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'

import { PreferencesProvider } from '@/app/providers/PreferencesProvider'
import { dePublicPortal } from '@/i18n/locales/de/publicPortal'
import { enPublicPortal } from '@/i18n/locales/en/publicPortal'
import { env } from '@/shared/config/env'

import HomePage from './HomePage'

function mount() {
  render(
    <PreferencesProvider>
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    </PreferencesProvider>,
  )
}

describe('public landing page', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('presents the brand and operational workflow in German by default', () => {
    mount()
    expect(screen.getAllByRole('link', { name: env.appName }).length).toBeGreaterThan(0)
    expect(screen.getByRole('heading', { name: dePublicPortal.heading })).toBeVisible()
    for (const step of dePublicPortal.steps) {
      expect(screen.getByRole('heading', { name: step.title })).toBeVisible()
    }
  })

  it('provides a localized keyboard shortcut to the main content', async () => {
    mount()
    await userEvent.tab()
    expect(screen.getByRole('link', { name: 'Zum Hauptinhalt springen' })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    expect(screen.getByRole('main')).toHaveFocus()
    await userEvent.selectOptions(screen.getByLabelText('Sprache'), 'en')
    expect(screen.getByRole('link', { name: 'Skip to main content' })).toBeInTheDocument()
  })

  it('links to registration, sign-in and account-free request tracking', () => {
    mount()
    expect(screen.getByRole('link', { name: dePublicPortal.register })).toHaveAttribute(
      'href',
      '/register',
    )
    for (const link of screen.getAllByRole('link', { name: dePublicPortal.signIn })) {
      expect(link).toHaveAttribute('href', '/login')
    }
    for (const link of screen.getAllByRole('link', { name: dePublicPortal.track })) {
      expect(link).toHaveAttribute('href', '/track')
    }
  })

  it('provides an honest coming-soon application entry without an unavailable download URL', () => {
    mount()
    expect(screen.getByRole('button', { name: 'App herunterladen' })).toBeDisabled()
    expect(screen.getByText('Bald verfügbar')).toBeVisible()
    expect(screen.queryByRole('link', { name: 'App herunterladen' })).not.toBeInTheDocument()
  })

  it('switches the complete landing page and application entry to English', async () => {
    mount()
    await userEvent.selectOptions(screen.getByLabelText('Sprache'), 'en')
    expect(screen.getByRole('heading', { name: enPublicPortal.heading })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Download App' })).toBeDisabled()
    expect(screen.getByText('Coming soon')).toBeVisible()
  })

  it('applies the selected appearance on the public landing page', async () => {
    mount()
    await userEvent.selectOptions(screen.getByLabelText('Darstellung'), 'dark')
    expect(document.documentElement).toHaveClass('dark')
    await userEvent.selectOptions(screen.getByLabelText('Darstellung'), 'light')
    expect(document.documentElement).not.toHaveClass('dark')
  })
})
