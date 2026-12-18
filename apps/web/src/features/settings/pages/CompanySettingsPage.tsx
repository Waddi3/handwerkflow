import { useCallback, useState } from 'react'
import { Navigate, useOutletContext } from 'react-router'

import { AuthAlert } from '@/features/auth/components/AuthControls'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { CompanyForm } from '@/features/companies/components/CompanyForm'
import { PageHeader, RemotePanel } from '@/features/companies/components/CompanyUi'
import { useRemoteResource } from '@/features/companies/hooks/useRemoteResource'
import type { CompanyProfileInput, WorkspaceContext } from '@/features/companies/types/companies'

import { settingsApi } from '../api/settingsApi'
import { useSettingsCopy } from '../hooks/useSettingsCopy'
import type { CompanySettingsProfile } from '../types/settings'

export default function CompanySettingsPage() {
  const workspace = useOutletContext<WorkspaceContext>()
  const { session } = useAuth()
  const base = `/app/workspaces/${encodeURIComponent(workspace.company.id)}`
  if (!workspace.roles.includes('company_admin')) return <Navigate to={base} replace />
  return (
    <CompanySettings key={`${session.user?.id}:${workspace.company.id}`} workspace={workspace} />
  )
}

function CompanySettings({ workspace }: { workspace: WorkspaceContext }) {
  const copy = useSettingsCopy()
  const companyId = workspace.company.id
  const load = useCallback(
    (signal: AbortSignal) => settingsApi.getCompany(companyId, signal),
    [companyId],
  )
  const { resource, reload } = useRemoteResource(companyId, load)
  return (
    <>
      <PageHeader title={copy.companyTitle} description={copy.companyDescription} />
      <RemotePanel resource={resource} retry={reload}>
        {(company) => <CompanySettingsForm company={company} workspace={workspace} />}
      </RemotePanel>
    </>
  )
}

function CompanySettingsForm({
  company,
  workspace,
}: {
  company: CompanySettingsProfile
  workspace: WorkspaceContext
}) {
  const copy = useSettingsCopy()
  const [profile, setProfile] = useState(company)
  const [saved, setSaved] = useState(false)

  async function save(input: CompanyProfileInput) {
    setSaved(false)
    const updated = await settingsApi.updateCompany(company.id, input)
    setProfile(updated)
    workspace.onCompanyNameChanged?.(updated.name)
    setSaved(true)
  }

  return (
    <div className="settings-company">
      <p className="auth-hint">{copy.companySlugHint}</p>
      {saved && <AuthAlert tone="success">{copy.saved}</AuthAlert>}
      <CompanyForm
        key={JSON.stringify(profile)}
        company={profile}
        onSave={save}
        returnTo={`/app/workspaces/${encodeURIComponent(company.id)}`}
      />
    </div>
  )
}
