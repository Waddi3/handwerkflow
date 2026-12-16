import { describe, expect, it } from 'vitest'
import { localTimestamp, profileInput, validHours, validSkills } from './technicianForm'

describe('technician form validation', () => {
  it('normalizes optional profile inputs and splits skills by line', () => {
    const form = new FormData()
    form.set('specialization', ' Heating ')
    form.set('skills', 'Boiler repair\r\n\n Plumbing ')
    form.set('timezone', 'Europe/Berlin')
    expect(profileInput(form)).toEqual({
      specialization: 'Heating',
      skills: ['Boiler repair', 'Plumbing'],
      work_phone: null,
      timezone: 'Europe/Berlin',
    })
  })
  it('rejects duplicate or excessive skills', () => {
    expect(validSkills(['Repair', 'repair'])).toBe(false)
    expect(validSkills(['x'.repeat(81)])).toBe(false)
    expect(validSkills([])).toBe(true)
  })
  it('accepts separate and adjacent hours and rejects overlap and overnight hours', () => {
    const hour = { weekday: 1, starts_at: '08:00', ends_at: '12:00' }
    expect(validHours([hour, { ...hour, starts_at: '12:00', ends_at: '17:00' }])).toBe(true)
    expect(validHours([hour, { ...hour, starts_at: '11:00', ends_at: '17:00' }])).toBe(false)
    expect(validHours([{ ...hour, starts_at: '22:00' }])).toBe(false)
    expect(validHours([])).toBe(true)
  })
  it('displays local times without browser timezone conversion', () => {
    expect(localTimestamp('2026-12-24T08:30')).toBe('2026-12-24 08:30')
  })
})
