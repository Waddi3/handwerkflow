import { Navigate, useOutletContext } from 'react-router'

import { PageHeader } from '../components/CompanyUi'
import { InvitationPanel } from '../components/InvitationPanel'
import { useCompanyCopy } from '../hooks/useCompanyCopy'
import type { Workspace } from '../types/companies'

export default function WorkspaceInvitationsPage() {
  const copy = useCompanyCopy()
  const workspace = useOutletContext<Workspace>()
  if (!workspace.roles.includes('company_admin'))
    return <Navigate to={`/app/workspaces/${encodeURIComponent(workspace.company.id)}`} replace />

  return (
    <>
      <PageHeader title={copy.invitations} description={workspace.company.name} />
      <InvitationPanel
        key={workspace.company.id}
        scope="company"
        companyId={workspace.company.id}
      />
    </>
  )
}
