import { Navigate, Outlet, useOutletContext } from 'react-router'
import type { Workspace } from '@/features/companies/types/companies'
import { canViewReports, canWriteReports, reportsPath } from '../types/workReports'
export function ReportAccessGate({ writerOnly = false }: { writerOnly?: boolean }) {
  const workspace = useOutletContext<Workspace>()
  if (!canViewReports(workspace))
    return <Navigate to={`/app/workspaces/${encodeURIComponent(workspace.company.id)}`} replace />
  if (writerOnly && !canWriteReports(workspace))
    return <Navigate to={reportsPath(workspace.company.id)} replace />
  return <Outlet context={workspace} />
}
