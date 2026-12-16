import { Navigate, Outlet, useOutletContext } from 'react-router'

import type { Workspace } from '@/features/companies/types/companies'

import { canManageRequests } from '../types/serviceRequests'

export function RequestAccessGate() {
  const workspace = useOutletContext<Workspace>()
  if (!canManageRequests(workspace)) {
    return <Navigate to={`/app/workspaces/${encodeURIComponent(workspace.company.id)}`} replace />
  }
  return <Outlet context={workspace} />
}
