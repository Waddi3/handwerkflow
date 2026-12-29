import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { PreferencesProvider } from '@/app/providers/PreferencesProvider'
import DemoPage from './DemoPage'
import { advance, initialJobs } from './workflow'

function mount() {
  return render(
    <PreferencesProvider>
      <MemoryRouter>
        <DemoPage />
      </MemoryRouter>
    </PreferencesProvider>,
  )
}

beforeEach(() => localStorage.clear())
afterEach(() => {
  vi.useRealTimers()
})

it('keeps one job across role changes, then resets the simulation', () => {
  mount()
  fireEvent.change(screen.getByLabelText('Sprache'), { target: { value: 'en' } })
  fireEvent.click(screen.getByRole('button', { name: /Dispatcher/ }))
  const job = within(screen.getByRole('article', { name: 'Cold radiator' }))
  const click = (name: string) => fireEvent.click(job.getByRole('button', { name }))
  click('Assign to Deniz')
  click('Continue as: Technician')
  click('Start work')
  fireEvent.change(job.getByLabelText('Labor time'), { target: { value: '90' } })
  click('Submit report')
  click('Continue as: Company admin')
  expect(job.getByText(/90 min/)).toBeVisible()
  click('Approve report')
  expect(job.getByText('Completed')).toBeVisible()
  fireEvent.click(screen.getByText('Start over'))
  expect(screen.queryByRole('article')).toBeNull()
  expect(screen.getByText('Exit demo')).toHaveAttribute('href', '/')
})

it('expires after twenty minutes even when roles change', () => {
  vi.useFakeTimers()
  mount()
  fireEvent.click(screen.getByText('Disposition'))
  act(() => {
    vi.advanceTimersByTime(600000)
  })
  fireEvent.click(screen.getByText('Techniker'))
  expect(screen.queryByText('Heizkörper bleibt kalt')).toBeNull()
  act(() => {
    vi.advanceTimersByTime(600000)
  })
  expect(screen.getByText(/Demo beendet/)).toBeVisible()
  expect(screen.queryByRole('article')).toBeNull()
})

it('rejects stale transitions and other roles without mutating another session', () => {
  const first = initialJobs()[0]!
  expect(advance(first, 'admin', 'open', 0)).toBe(first)
  const assigned = advance(first, 'dispatcher', 'open', 0)
  expect(advance(assigned, 'technician', 'working', 60)).toBe(assigned)
  expect(initialJobs()[0]?.stage).toBe('open')
})
