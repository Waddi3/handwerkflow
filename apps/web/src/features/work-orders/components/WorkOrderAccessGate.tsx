import { Navigate, Outlet, useOutletContext } from 'react-router'

import type { Workspace } from '@/features/companies/types/companies'

import { canManageWorkOrders, canViewWorkOrders, workOrdersPath } from '../types/workOrders'

export function WorkOrderAccessGate({ managerOnly = false }: { managerOnly?: boolean }) {
  const workspace = useOutletContext<Workspace>()
  if (!canViewWorkOrders(workspace)) {
    return <Navigate to={`/app/workspaces/${encodeURIComponent(workspace.company.id)}`} replace />
  }
  if (managerOnly && !canManageWorkOrders(workspace)) {
    return <Navigate to={workOrdersPath(workspace.company.id)} replace />
  }
  return <Outlet context={workspace} />
}
