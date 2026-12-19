import { ArrowLeft, ShieldCheck } from 'lucide-react'
import { useCallback, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useNavigate, useOutletContext, useParams } from 'react-router'

import { AuthAlert, AuthButton } from '@/features/auth/components/AuthControls'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { useAuthAction } from '@/features/auth/hooks/useAuthAction'

import { teamApi } from '../api/teamApi'
import { Badge, PageHeader, RemotePanel, RoleBadges } from '../components/CompanyUi'
import { useCompanyCopy } from '../hooks/useCompanyCopy'
import { useRemoteResource } from '@/shared/hooks/useRemoteResource'
import type { CompanyRole, Workspace } from '../types/companies'
import { companyRoles } from '../types/team'
import type { CompanyMember } from '../types/team'
import { companyErrorMessage } from '../utils/companyErrors'

export default function WorkspaceMemberPage() {
  const workspace = useOutletContext<Workspace>()
  const { membershipId = '' } = useParams()
  if (!workspace.roles.includes('company_admin')) {
    return <Navigate to={`/app/workspaces/${encodeURIComponent(workspace.company.id)}`} replace />
  }
  return (
    <MemberDetails
      key={`${workspace.company.id}:${membershipId}`}
      workspace={workspace}
      membershipId={membershipId}
    />
  )
}

function MemberDetails({
  workspace,
  membershipId,
}: {
  workspace: Workspace
  membershipId: string
}) {
  const copy = useCompanyCopy()
  const { session } = useAuth()
  const navigate = useNavigate()
  const [notice, setNotice] = useState('')
  const companyId = workspace.company.id
  const base = `/app/workspaces/${encodeURIComponent(companyId)}`
  const load = useCallback(
    (signal: AbortSignal) => teamApi.getMember(companyId, membershipId, signal),
    [companyId, membershipId],
  )
  const { resource, reload } = useRemoteResource(
    JSON.stringify([session.user?.id, companyId, membershipId]),
    load,
  )

  function updated(message: string, self: boolean) {
    if (self) {
      // Remount the workspace picker to obtain the current membership and role set.
      void navigate('/app', { replace: true })
      return
    }
    setNotice(message)
    reload()
  }

  return (
    <>
      <Link to={`${base}/members`} className="management-link team-back-link">
        <ArrowLeft size={17} aria-hidden="true" />
        {copy.team}
      </Link>
      {notice && <AuthAlert tone="success">{notice}</AuthAlert>}
      <RemotePanel resource={resource} retry={reload}>
        {(member) => (
          <MemberEditor
            member={member}
            workspace={workspace}
            updated={updated}
            clearNotice={() => setNotice('')}
          />
        )}
      </RemotePanel>
    </>
  )
}

function MemberEditor({
  member,
  workspace,
  updated,
  clearNotice,
}: {
  member: CompanyMember
  workspace: Workspace
  updated: (message: string, self: boolean) => void
  clearNotice: () => void
}) {
  const copy = useCompanyCopy()
  const { pending, failure, run } = useAuthAction()
  const [roles, setRoles] = useState<CompanyRole[]>(member.roles)
  const active = member.status === 'active'
  const self = member.id === workspace.membership_id
  const changed =
    roles.length !== member.roles.length || roles.some((role) => !member.roles.includes(role))
  const companyId = workspace.company.id

  function toggle(role: CompanyRole) {
    setRoles((current) =>
      current.includes(role) ? current.filter((value) => value !== role) : [...current, role],
    )
  }

  function saveRoles(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!changed || !roles.length || pending) return
    if (self && !window.confirm(copy.selfRoleChangeConfirm)) return
    clearNotice()
    void run(async () => {
      await teamApi.updateRoles(companyId, member.id, roles)
      updated(copy.rolesSaved, self)
    })
  }

  function changeStatus() {
    const confirmation = active
      ? self
        ? copy.selfDeactivateConfirm
        : copy.memberDeactivateConfirm
      : copy.memberReactivateConfirm
    if (pending || !window.confirm(confirmation)) return
    clearNotice()
    void run(async () => {
      if (active) {
        await teamApi.deactivate(companyId, member.id)
        updated(copy.memberDeactivated, self)
      } else {
        await teamApi.reactivate(companyId, member.id)
        updated(copy.memberReactivated, self)
      }
    })
  }

  return (
    <>
      <PageHeader
        title={member.user.name || member.user.email}
        description={member.user.email}
        actions={<Badge tone={active ? 'success' : 'neutral'}>{copy[member.status]}</Badge>}
      />
      {self && <AuthAlert tone="info">{copy.ownMembership}</AuthAlert>}
      {failure && (
        <AuthAlert>
          {failure.status === 409 ? copy.memberConflict : companyErrorMessage(failure, copy)}
        </AuthAlert>
      )}
      <div className="management-detail-grid">
        <section className="management-surface management-form-surface team-role-editor">
          <header className="management-section-header">
            <h2>
              <ShieldCheck size={20} aria-hidden="true" />
              {copy.roles}
            </h2>
          </header>
          <RoleBadges roles={member.roles} />
          <form className="management-form" onSubmit={saveRoles}>
            <fieldset disabled={pending}>
              <fieldset
                className="role-fieldset"
                aria-describedby={roles.length ? undefined : 'team-roles-required'}
              >
                <legend>{copy.assignRoles}</legend>
                {companyRoles.map((role) => (
                  <label key={role}>
                    <input
                      type="checkbox"
                      checked={roles.includes(role)}
                      onChange={() => toggle(role)}
                    />
                    {copy.roleNames[role]}
                  </label>
                ))}
                {!roles.length && (
                  <p className="auth-field-error" id="team-roles-required">
                    {copy.roleRequired}
                  </p>
                )}
              </fieldset>
              <div className="management-actions">
                <AuthButton type="submit" pending={pending} disabled={!changed || !roles.length}>
                  {copy.saveRoles}
                </AuthButton>
              </div>
            </fieldset>
          </form>
        </section>
        <section className="management-surface management-status-panel">
          <header className="management-section-header">
            <h2>{copy.membershipStatus}</h2>
            <Badge tone={active ? 'success' : 'neutral'}>{copy[member.status]}</Badge>
          </header>
          <p>{active ? copy.memberDeactivateDescription : copy.memberReactivateDescription}</p>
          {active ? (
            <button
              type="button"
              className="management-danger-button"
              disabled={pending}
              onClick={changeStatus}
            >
              {copy.deactivateMember}
            </button>
          ) : (
            <AuthButton type="button" pending={pending} onClick={changeStatus}>
              {copy.reactivateMember}
            </AuthButton>
          )}
        </section>
      </div>
    </>
  )
}
