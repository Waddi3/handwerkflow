import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearPendingInvitation,
  isInvitationToken,
  readPendingInvitation,
  rememberInvitation,
} from './pendingInvitation'

const token = 'f'.repeat(64)

beforeEach(() => {
  sessionStorage.clear()
  localStorage.clear()
})

afterEach(() => {
  vi.useRealTimers()
  sessionStorage.clear()
})

describe('pending invitation', () => {
  it('only accepts a 64-character lowercase hexadecimal token', () => {
    expect(isInvitationToken(token)).toBe(true)
    expect(isInvitationToken('x'.repeat(64))).toBe(false)
    expect(rememberInvitation('invalid')).toBe(false)
    expect(readPendingInvitation()).toBeNull()
  })

  it('preserves the token in the same browser tab, not local storage', () => {
    expect(rememberInvitation(token)).toBe(true)
    expect(readPendingInvitation()).toBe(token)
    expect(localStorage.length).toBe(0)
  })

  it('expires the local continuation after 30 minutes', () => {
    vi.useFakeTimers()
    expect(rememberInvitation(token)).toBe(true)
    vi.advanceTimersByTime(30 * 60 * 1000)
    expect(readPendingInvitation()).toBeNull()
    expect(sessionStorage.length).toBe(0)
  })

  it('clears the stored token when acceptance finishes or is canceled', () => {
    rememberInvitation(token)
    clearPendingInvitation()
    expect(readPendingInvitation()).toBeNull()
  })
})
