import { useRef, useState } from 'react'

import { getApiError } from '@/shared/lib/api/errors'
import type { ApiFailure } from '@/shared/lib/api/errors'

export function useAuthAction() {
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState<ApiFailure | null>(null)
  const locked = useRef(false)

  async function run(action: () => Promise<void>): Promise<boolean> {
    if (locked.current) return false

    locked.current = true
    setPending(true)
    setFailure(null)

    try {
      await action()
      return true
    } catch (error) {
      setFailure(getApiError(error))
      return false
    } finally {
      locked.current = false
      setPending(false)
    }
  }

  function showValidationErrors(fieldErrors: Record<string, string[]>) {
    setFailure({
      status: 422,
      code: 'CLIENT_VALIDATION',
      message: '',
      fieldErrors,
    })
  }

  return { pending, failure, run, showValidationErrors }
}
