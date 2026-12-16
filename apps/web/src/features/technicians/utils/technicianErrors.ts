import type { ApiFailure } from '@/shared/lib/api/errors'

export function invalid(
  failure: ApiFailure | null,
  key: string,
  message: string,
): string | undefined {
  return Object.keys(failure?.fieldErrors ?? {}).some(
    (field) => field === key || field.startsWith(`${key}.`),
  )
    ? message
    : undefined
}
