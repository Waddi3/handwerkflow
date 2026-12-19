import { useCallback } from 'react'
import { useParams } from 'react-router'

import { useAuth } from '@/features/auth/hooks/useAuth'

import { companyApi } from '../api/companyApi'
import { useRemoteResource } from '@/shared/hooks/useRemoteResource'

export function usePlatformCompany() {
  const { companyId = '' } = useParams()
  const { session } = useAuth()
  const load = useCallback(
    (signal: AbortSignal) => companyApi.getCompany(companyId, signal),
    [companyId],
  )
  return useRemoteResource(`${session.user?.id ?? ''}:${companyId}`, load)
}
