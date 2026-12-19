import { describe, expect, it } from 'vitest'

import { credentialLinkParams } from './credentialLink'

describe('credential links', () => {
  it('does not combine credentials from a query and a fragment', () => {
    const params = credentialLinkParams('?token=old&email=old%40example.com', '#token=new')
    expect(params.get('token')).toBe('new')
    expect(params.get('email')).toBeNull()
  })

  it('does not fall back to a query token when the fragment is invalid', () => {
    expect(credentialLinkParams('?token=old', '#invalid').get('token')).toBeNull()
  })
})
