import { describe, expect, it } from 'vitest'

import {
  buildPublicInput,
  buildTransitionInput,
  newSubmissionKey,
  parseTrackingInput,
  tokenFromHash,
} from './requestForm'

describe('request form utilities', () => {
  it('generates distinct cryptographic 32-byte submission keys', () => {
    const key = newSubmissionKey()
    expect(key).toMatch(/^[a-f0-9]{64}$/)
    expect(newSubmissionKey()).not.toBe(key)
  })

  it('normalizes public form fields and leaves optional phone null', () => {
    const form = new FormData()
    form.set('contact_name', ' Anna Beispiel ')
    form.set('email', ' ANNA@EXAMPLE.TEST ')
    form.set('country_code', 'de')
    form.set('subject', ' Reparatur ')
    const key = 'b'.repeat(64)
    expect(buildPublicInput(form, key)).toMatchObject({
      contact_name: 'Anna Beispiel',
      email: 'anna@example.test',
      country_code: 'DE',
      subject: 'Reparatur',
      phone: null,
      submission_key: key,
    })
  })

  it('sends an optional resume date only for a hold action', () => {
    const form = new FormData()
    form.set('reason', ' Wait ')
    form.set('expected_resume_date', '2027-01-02')
    expect(buildTransitionInput(form, 'hold')).toEqual({
      reason: 'Wait',
      expected_resume_date: '2027-01-02',
    })
    expect(buildTransitionInput(form, 'reject')).toEqual({ reason: 'Wait' })
  })

  it('extracts valid tokens while always navigating to a local tracking route', () => {
    const token = 'c'.repeat(64)
    const path = `/track#token=${token}`
    expect(parseTrackingInput(token)).toBe(path)
    expect(parseTrackingInput(`https://example.test/track#token=${token}`)).toBe(path)
    expect(tokenFromHash(`#token=${token}`)).toBe(token)
    expect(parseTrackingInput('javascript:alert(1)')).toBeNull()
    expect(tokenFromHash('#token=weak')).toBeNull()
  })
})
