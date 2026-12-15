import { Navigate, Outlet, useOutletContext } from 'react-router'

import type { Workspace } from '@/features/companies/types/companies'

import { canManageCustomers } from '../types/customers'

export function CustomerAccessGate() {
  const workspace = useOutletContext<Workspace>()
  if (!canManageCustomers(workspace)) {
    return <Navigate to={`/app/workspaces/${encodeURIComponent(workspace.company.id)}`} replace />
  }
  return <Outlet context={workspace} />
}
