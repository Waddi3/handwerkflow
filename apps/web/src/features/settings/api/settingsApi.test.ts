import { beforeEach, describe, expect, it, vi } from 'vitest'
import { settingsApi } from './settingsApi'
import { settingsRoutes } from './settingsRoutes'

const mocks = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn(), csrf: vi.fn() }))
vi.mock('@/shared/lib/api/client', () => ({ apiClient: { get: mocks.get, put: mocks.put } }))
vi.mock('@/shared/lib/api/csrf', () => ({ initializeCsrf: mocks.csrf }))

const profile = {
  name: 'Nordwerk',
  email: 'office@example.test',
  phone: null,
  street: 'Hauptstraße',
  house_number: '1',
  postal_code: '10115',
  city: 'Berlin',
  country_code: 'DE',
}
const company = { ...profile, id: 'c/1', slug: 'nordwerk' }
function response(data: unknown) {
  return { data: { success: true, message: null, data } }
}

beforeEach(() => {
  mocks.get.mockReset().mockResolvedValue(response(company))
  mocks.put.mockReset().mockResolvedValue(response(company))
  mocks.csrf.mockReset().mockResolvedValue(undefined)
})

describe('settings API', () => {
  it('reads only the selected company and forwards cancellation', async () => {
    const signal = new AbortController().signal
    await expect(settingsApi.getCompany(company.id, signal)).resolves.toEqual(company)
    expect(mocks.get).toHaveBeenCalledWith(
      settingsRoutes.companyRead.replace('{company}', 'c%2F1'),
      { signal },
    )
    expect(mocks.csrf).not.toHaveBeenCalled()
  })
  it('rejects a mismatched tenant response', async () => {
    mocks.get.mockResolvedValue(response({ ...company, id: 'other' }))
    await expect(settingsApi.getCompany(company.id)).rejects.toThrow(
      'Invalid company settings response.',
    )
  })
  it('uses CSRF and sends only editable profile fields', async () => {
    await settingsApi.updateCompany(company.id, profile)
    expect(mocks.csrf.mock.invocationCallOrder[0] ?? Infinity).toBeLessThan(
      mocks.put.mock.invocationCallOrder[0] ?? -Infinity,
    )
    expect(mocks.put).toHaveBeenCalledWith(
      settingsRoutes.companyUpdate.replace('{company}', 'c%2F1'),
      profile,
    )
  })
  it('saves personal profile and preferences independently', async () => {
    const name = { first_name: 'Max', last_name: 'Muster' }
    const preferences = { locale: 'en', theme: 'dark' } as const
    await settingsApi.updateProfile(name)
    await settingsApi.updatePreferences(preferences)
    expect(mocks.put).toHaveBeenNthCalledWith(1, settingsRoutes.profile, name)
    expect(mocks.put).toHaveBeenNthCalledWith(2, settingsRoutes.preferences, preferences)
    expect(mocks.csrf).toHaveBeenCalledTimes(2)
  })
})
