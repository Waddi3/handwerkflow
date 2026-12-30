import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { expect, it, vi, afterEach } from 'vitest'
import userEvent from '@testing-library/user-event'
import { PreferencesProvider } from '@/app/providers/PreferencesProvider'
import FullDemo from './FullDemo'
import { apiClient } from '@/shared/lib/api/client'
import { enter, readVisit } from './visit'

vi.mock(import('./visit'), async (importOriginal) => {
  const actual = await importOriginal()

  return {
    ...actual,
    enter: vi.fn(),
    readVisit: vi.fn(() => null),
    forgetVisit: vi.fn(),
  }
})

vi.mock('@/shared/lib/api/csrf', () => ({ initializeCsrf: vi.fn() }))
vi.mock('@/shared/lib/api/client', () => ({ apiClient: { post: vi.fn() } }))

afterEach(() => {
  vi.clearAllMocks()
  vi.mocked(readVisit).mockReset().mockReturnValue(null)
})

function mount(bar = false) {
  localStorage.clear()
  render(
    <PreferencesProvider>
      <MemoryRouter>
        <FullDemo bar={bar} />
      </MemoryRouter>
    </PreferencesProvider>,
  )
}

it('opens an isolated visit without asking for a password', async () => {
  mount()
  vi.mocked(apiClient.post).mockResolvedValueOnce({
    data: { company: 'a'.repeat(26), token: 'c'.repeat(64), seconds: 1199 },
  })
  await userEvent.click(screen.getByText('Disposition', { exact: false, selector: 'strong' }))
  expect(apiClient.post).toHaveBeenCalledWith(
    '/public/demo',
    { role: 'dispatcher' },
    { timeout: 60000 },
  )
  expect(enter).toHaveBeenCalledWith(
    expect.objectContaining({ role: 'dispatcher', company: 'a'.repeat(26) }),
  )
})

it('allows retry without entering a workspace when provisioning fails', async () => {
  mount()
  vi.mocked(apiClient.post).mockRejectedValueOnce(new Error('busy'))
  await userEvent.click(screen.getByText(/Firmenadmin/))
  expect(await screen.findByRole('alert')).toBeVisible()
  expect(apiClient.post).toHaveBeenCalledTimes(1)
  expect(enter).not.toHaveBeenCalled()
})

it('locks the picker while navigating and reuses the active visit', async () => {
  const visit = {
    role: 'admin' as const,
    token: 'c'.repeat(64),
    company: 'a'.repeat(26),
    until: 12345,
  }
  vi.mocked(readVisit).mockReturnValue(visit)
  mount(true)
  const picker = screen.getByRole('combobox')
  await userEvent.selectOptions(picker, 'technician')
  expect(picker).toBeDisabled()
  expect(screen.getByRole('status')).toBeVisible()
  expect(enter).toHaveBeenCalledWith({ ...visit, role: 'technician' })
  expect(apiClient.post).not.toHaveBeenCalled()
})
