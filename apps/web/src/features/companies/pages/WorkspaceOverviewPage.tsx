import { Building2, UsersRound } from 'lucide-react'
import { Link, useOutletContext } from 'react-router'

import { PageHeader, RoleBadges } from '../components/CompanyUi'
import { useCompanyCopy } from '../hooks/useCompanyCopy'
import type { Workspace } from '../types/companies'

export default function WorkspaceOverviewPage() {
  const copy = useCompanyCopy()
  const workspace = useOutletContext<Workspace>()
  return (
    <>
      <PageHeader title={workspace.company.name} description={copy.workspaceOverviewDescription} />
      <section className="management-surface workspace-summary">
        <span className="management-company-icon">
          <Building2 size={28} strokeWidth={1.75} aria-hidden="true" />
        </span>
        <div>
          <h2>{workspace.company.name}</h2>
          <RoleBadges roles={workspace.roles} />
        </div>
        {workspace.roles.includes('company_admin') && (
          <Link
            className="auth-button auth-button--primary"
            to={`/app/workspaces/${encodeURIComponent(workspace.company.id)}/invitations`}
          >
            <UsersRound aria-hidden="true" size={18} />
            {copy.invitations}
          </Link>
        )}
      </section>
    </>
  )
}
