import { Navigate, Outlet, useOutletContext } from 'react-router'
import type { Workspace } from '@/features/companies/types/companies'
import { calendarPath, canManageAppointments, canViewAppointments } from '../types/appointments'

export function AppointmentAccessGate({ managerOnly = false }: { managerOnly?: boolean }) {
  const workspace = useOutletContext<Workspace>()
  if (!canViewAppointments(workspace))
    return <Navigate to={`/app/workspaces/${encodeURIComponent(workspace.company.id)}`} replace />
  if (managerOnly && !canManageAppointments(workspace))
    return <Navigate to={calendarPath(workspace.company.id)} replace />
  return <Outlet context={workspace} />
}
