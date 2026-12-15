const storageKey = 'handwerkflow.pending-company-invitation'
const ttl = 30 * 60 * 1000

export function isInvitationToken(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
}

export function rememberInvitation(token: string): boolean {
  if (!isInvitationToken(token)) return false
  try {
    sessionStorage.setItem(storageKey, JSON.stringify({ token, expiresAt: Date.now() + ttl }))
    return true
  } catch {
    return false
  }
}

export function clearPendingInvitation(): void {
  try {
    sessionStorage.removeItem(storageKey)
  } catch {
    // Storage may be unavailable in restricted browser contexts.
  }
}

export function readPendingInvitation(): string | null {
  try {
    const raw = sessionStorage.getItem(storageKey)
    if (!raw) return null
    const value: unknown = JSON.parse(raw)
    if (
      typeof value === 'object' &&
      value !== null &&
      'token' in value &&
      'expiresAt' in value &&
      isInvitationToken(value.token) &&
      typeof value.expiresAt === 'number' &&
      Number.isFinite(value.expiresAt) &&
      value.expiresAt > Date.now()
    ) {
      return value.token
    }
    clearPendingInvitation()
  } catch {
    clearPendingInvitation()
  }
  return null
}
