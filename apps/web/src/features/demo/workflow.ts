export type Role = 'dispatcher' | 'technician' | 'admin'
export type Stage = 'open' | 'assigned' | 'working' | 'review' | 'done'
export type Job = { id: number; stage: Stage; minutes: number }

export const owner: Record<Stage, Role | null> = {
  open: 'dispatcher',
  assigned: 'technician',
  working: 'technician',
  review: 'admin',
  done: null,
}
const next: Record<Stage, Stage> = {
  open: 'assigned',
  assigned: 'working',
  working: 'review',
  review: 'done',
  done: 'done',
}

export function initialJobs(): Job[] {
  return [
    { id: 401, stage: 'open', minutes: 0 },
    { id: 402, stage: 'assigned', minutes: 0 },
    { id: 403, stage: 'review', minutes: 60 },
  ]
}

export function advance(job: Job, role: Role, expected: Stage, minutes: number): Job {
  if (job.stage !== expected || owner[expected] !== role) return job
  if (expected === 'working' && ![30, 60, 90].includes(minutes)) return job
  return { ...job, stage: next[expected], minutes: expected === 'working' ? minutes : job.minutes }
}
