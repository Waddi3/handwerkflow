export const sandbox = import.meta.env.VITE_HWF_SANDBOX === 'true'
export const demoUrl = import.meta.env.VITE_FULL_DEMO_URL as string | undefined
const key = 'hwf:sandbox:visit'
export const roles = ['admin', 'dispatcher', 'technician'] as const
export type DemoRole = (typeof roles)[number]
type Visit = { token: string; role: DemoRole; company: string; until: number }

export function readVisit(): Visit | null {
  if (!sandbox) return null
  try {
    const visit = JSON.parse(sessionStorage.getItem(key) ?? 'null') as Visit | null
    if (
      visit &&
      roles.includes(visit.role) &&
      /^[a-f0-9]{64}$/.test(visit.token) &&
      /^[a-z0-9]{26}$/i.test(visit.company) &&
      Number.isFinite(visit.until) &&
      visit.until > Date.now()
    )
      return visit
  } catch {
    return null
  }
  return null
}

export function forgetVisit() {
  sessionStorage.removeItem(key)
}
export function enter(visit: Visit) {
  sessionStorage.setItem(key, JSON.stringify(visit))
  window.location.replace('/app/workspaces/' + encodeURIComponent(visit.company))
}
