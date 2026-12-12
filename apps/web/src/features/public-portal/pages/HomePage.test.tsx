import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { env } from '@/shared/config/env'
import { getApiHealth } from '@/shared/lib/api/health'

import HomePage from './HomePage'

vi.mock('@/shared/lib/api/health', () => ({
  getApiHealth: vi.fn(),
}))

const mockedGetApiHealth = vi.mocked(getApiHealth)

describe('HomePage', () => {
  beforeEach(() => {
    mockedGetApiHealth.mockReset()
  })

  it('renders the application heading and description', () => {
    mockedGetApiHealth.mockImplementation(() => new Promise(() => {}))

    render(<HomePage />)

    expect(
      screen.getByRole('heading', {
        name: env.appName,
      }),
    ).toBeInTheDocument()

    expect(screen.getByText('Field Service Management für Handwerksbetriebe')).toBeInTheDocument()
  })

  it('displays the checking state while the request is pending', () => {
    mockedGetApiHealth.mockImplementation(() => new Promise(() => {}))

    render(<HomePage />)

    expect(screen.getByRole('status')).toHaveTextContent('Verbindung wird geprüft …')
  })

  it('displays the connected state when the API is healthy', async () => {
    mockedGetApiHealth.mockResolvedValue({
      status: 'healthy',
      checks: {
        application: 'up',
        database: 'up',
      },
    })

    render(<HomePage />)

    expect(await screen.findByText('API verbunden')).toBeInTheDocument()
  })

  it('displays the unavailable state when the API request fails', async () => {
    mockedGetApiHealth.mockRejectedValue(new Error('Network error'))

    render(<HomePage />)

    expect(await screen.findByText('API nicht erreichbar')).toBeInTheDocument()
  })

  it('aborts the pending request when the component unmounts', () => {
    mockedGetApiHealth.mockImplementation(() => new Promise(() => {}))

    const { unmount } = render(<HomePage />)

    const signal = mockedGetApiHealth.mock.calls[0]?.[0]

    expect(signal).toBeDefined()
    expect(signal?.aborted).toBe(false)

    unmount()

    expect(signal?.aborted).toBe(true)
  })
})
