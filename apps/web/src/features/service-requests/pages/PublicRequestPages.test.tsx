import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { PreferencesProvider } from '@/app/providers/PreferencesProvider'
import { deServiceRequests as copy } from '@/i18n/locales/de/serviceRequests'

import { serviceRequestApi } from '../api/serviceRequestApi'
import type { PublicTracking } from '../types/serviceRequests'
import PublicRequestPage from './PublicRequestPage'
import TrackingPage from './TrackingPage'

vi.mock('../api/serviceRequestApi', () => ({
  serviceRequestApi: {
    getPublicCompany: vi.fn(),
    submitPublic: vi.fn(),
    track: vi.fn(),
  },
}))

const company = {
  name: 'Nordwerk Service',
  slug: 'nordwerk',
  email: 'office@example.test',
  phone: null,
}
const token = 'b'.repeat(64)
const path = `/track#token=${token}`
const receipt = { reference: 'PUBLIC-REFERENCE', tracking_path: path }
const tracking: PublicTracking = {
  reference: receipt.reference,
  company_name: company.name,
  company_email: company.email,
  company_phone: null,
  status: 'new',
  created_at: '2026-12-16T00:00:00Z',
  timeline: [{ status: 'new', created_at: '2026-12-16T00:00:00Z' }],
}

function renderPublic(url = '/request/nordwerk') {
  return render(
    <PreferencesProvider>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/request/:companySlug" element={<PublicRequestPage />} />
          <Route path="/track" element={<TrackingPage />} />
        </Routes>
      </MemoryRouter>
    </PreferencesProvider>,
  )
}

async function fillForm() {
  const user = userEvent.setup()
  await user.type(await screen.findByRole('textbox', { name: copy.contactName }), 'Anna Beispiel')
  await user.type(screen.getByRole('textbox', { name: copy.email }), 'anna@example.test')
  await user.type(screen.getByRole('textbox', { name: copy.street }), 'Musterstraße')
  await user.type(screen.getByRole('textbox', { name: copy.houseNumber }), '10')
  await user.type(screen.getByRole('textbox', { name: copy.postalCode }), '20095')
  await user.type(screen.getByRole('textbox', { name: copy.city }), 'Hamburg')
  await user.type(screen.getByRole('textbox', { name: copy.subject }), 'Heizung')
  await user.type(screen.getByRole('textbox', { name: copy.description }), 'Heizung defekt')
  return user
}

beforeEach(() => {
  localStorage.clear()
  vi.mocked(serviceRequestApi.getPublicCompany).mockReset().mockResolvedValue(company)
  vi.mocked(serviceRequestApi.submitPublic).mockReset().mockResolvedValue(receipt)
  vi.mocked(serviceRequestApi.track).mockReset().mockResolvedValue(tracking)
})

describe('public service requests', () => {
  it('submits a guest request to the company and shows the private tracking link', async () => {
    renderPublic()
    const user = await fillForm()
    await user.click(screen.getByRole('button', { name: copy.submit }))
    expect(await screen.findByRole('heading', { name: copy.submittedTitle })).toBeVisible()
    expect(screen.getByRole('textbox', { name: copy.trackingLink })).toHaveValue(
      `${window.location.origin}${path}`,
    )
    expect(serviceRequestApi.submitPublic).toHaveBeenCalledWith(company.slug, {
      contact_name: 'Anna Beispiel',
      email: 'anna@example.test',
      phone: null,
      street: 'Musterstraße',
      house_number: '10',
      postal_code: '20095',
      city: 'Hamburg',
      country_code: 'DE',
      subject: 'Heizung',
      description: 'Heizung defekt',
      submission_key: expect.stringMatching(/^[0-9a-f]{64}$/),
    })
    await user.click(screen.getByRole('link', { name: copy.track }))
    expect(await screen.findByRole('heading', { name: copy.trackingTitle })).toBeVisible()
    expect(serviceRequestApi.track).toHaveBeenCalledWith(token, expect.any(AbortSignal))
  })

  it('reuses the original submission key after a failed network request', async () => {
    vi.mocked(serviceRequestApi.submitPublic)
      .mockRejectedValueOnce(new Error('Network error'))
      .mockResolvedValue(receipt)
    renderPublic()
    const user = await fillForm()
    await user.click(screen.getByRole('button', { name: copy.submit }))
    expect(await screen.findByRole('alert')).toBeVisible()
    await user.click(screen.getByRole('button', { name: copy.submit }))
    expect(await screen.findByRole('heading', { name: copy.submittedTitle })).toBeVisible()
    expect(serviceRequestApi.submitPublic).toHaveBeenCalledTimes(2)
    expect(vi.mocked(serviceRequestApi.submitPublic).mock.calls[0]?.[1]).toEqual(
      vi.mocked(serviceRequestApi.submitPublic).mock.calls[1]?.[1],
    )
  })

  it('loads status from a valid fragment and refreshes the actual timeline', async () => {
    vi.mocked(serviceRequestApi.track)
      .mockResolvedValueOnce(tracking)
      .mockResolvedValue({
        ...tracking,
        status: 'under_review',
        timeline: [
          ...tracking.timeline,
          { status: 'under_review', created_at: '2026-12-16T01:00:00Z' },
        ],
      })
    renderPublic(path)
    expect(await screen.findByRole('heading', { name: copy.trackingTitle })).toBeVisible()
    expect(screen.getByText(receipt.reference)).toBeVisible()
    expect(screen.getAllByText(copy.publicStatuses.new).length).toBeGreaterThan(0)
    await userEvent.click(screen.getByRole('button', { name: copy.refresh }))
    await waitFor(() =>
      expect(screen.getAllByText(copy.publicStatuses.under_review).length).toBeGreaterThan(0),
    )
    expect(serviceRequestApi.track).toHaveBeenCalledTimes(2)
    expect(screen.queryByText(copy.reason)).not.toBeInTheDocument()
    expect(screen.queryByText(copy.actor)).not.toBeInTheDocument()
  })

  it('rejects invalid fragments without calling the tracking API, and accepts a pasted valid link', async () => {
    renderPublic('/track#token=bad')
    expect(screen.getByText(copy.invalidToken)).toBeVisible()
    expect(serviceRequestApi.track).not.toHaveBeenCalled()
    await userEvent.type(
      screen.getByRole('textbox', { name: copy.trackInput }),
      `https://example.test${path}`,
    )
    await userEvent.click(screen.getByRole('button', { name: copy.track }))
    expect(await screen.findByText(receipt.reference)).toBeVisible()
    expect(serviceRequestApi.track).toHaveBeenCalledWith(token, expect.any(AbortSignal))
  })
})
