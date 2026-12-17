import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'

import { PreferencesProvider } from '@/app/providers/PreferencesProvider'

import NotFoundPage from './NotFoundPage'

function renderNotFoundPage() {
  return render(
    <PreferencesProvider>
      <MemoryRouter initialEntries={['/unknown-page']}>
        <Routes>
          <Route path="/" element={<h1>Home Page</h1>} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </MemoryRouter>
    </PreferencesProvider>,
  )
}

describe('NotFoundPage', () => {
  beforeEach(() => localStorage.clear())

  it('displays the not found message in English', () => {
    localStorage.setItem('handwerkflow.locale', 'en')
    renderNotFoundPage()
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeVisible()
  })

  it('displays the not found message', () => {
    renderNotFoundPage()

    expect(screen.getByText('404')).toBeInTheDocument()
    expect(screen.getByText('Seite nicht gefunden')).toBeInTheDocument()
  })

  it('provides a link to the home page', () => {
    renderNotFoundPage()

    expect(
      screen.getByRole('link', {
        name: 'Zur Startseite',
      }),
    ).toHaveAttribute('href', '/')
  })

  it('navigates to the home page when the link is clicked', async () => {
    const user = userEvent.setup()

    renderNotFoundPage()

    await user.click(
      screen.getByRole('link', {
        name: 'Zur Startseite',
      }),
    )

    expect(
      screen.getByRole('heading', {
        name: 'Home Page',
      }),
    ).toBeInTheDocument()
  })
})
