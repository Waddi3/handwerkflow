import { Navigate, Outlet, useOutletContext } from 'react-router'
import type { Workspace } from '@/features/companies/types/companies'
import {
  canManageTechnicians,
  canViewOwnProfile,
  canViewTechnicians,
  techniciansPath,
} from '../types/technicians'

export function TechnicianAccessGate({ mode }: { mode: 'directory' | 'manage' | 'own' | 'view' }) {
  const workspace = useOutletContext<Workspace>()
  const directory = canViewTechnicians(workspace)
  const own = canViewOwnProfile(workspace)
  const allowed =
    mode === 'manage'
      ? canManageTechnicians(workspace)
      : mode === 'directory'
        ? directory
        : mode === 'own'
          ? own
          : directory || own
  if (allowed) return <Outlet context={workspace} />
  const base = techniciansPath(workspace.company.id)
  return (
    <Navigate
      to={
        directory
          ? base
          : own
            ? `${base}/me`
            : `/app/workspaces/${encodeURIComponent(workspace.company.id)}`
      }
      replace
    />
  )
}
