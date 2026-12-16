import { invalid } from '../utils/technicianErrors'
import { useCallback, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useOutletContext, useParams } from 'react-router'
import { AuthAlert, AuthButton } from '@/features/auth/components/AuthControls'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { useAuthAction } from '@/features/auth/hooks/useAuthAction'
import { Badge, PageHeader, RemotePanel } from '@/features/companies/components/CompanyUi'
import { useRemoteResource } from '@/features/companies/hooks/useRemoteResource'
import type { Workspace } from '@/features/companies/types/companies'
import { RequestTextArea } from '@/features/service-requests/components/RequestUi'
import { field } from '@/features/service-requests/utils/requestForm'
import { technicianApi } from '../api/technicianApi'
import { TechnicianBadges, TechnicianError } from '../components/TechnicianUi'
import { UnavailabilityPanel } from '../components/UnavailabilityPanel'
import { WorkingHoursPanel } from '../components/WorkingHoursPanel'
import { useTechnicianCopy } from '../hooks/useTechnicianCopy'
import {
  canManageTechnicians,
  canViewTechnicians,
  technicianPath,
  techniciansPath,
} from '../types/technicians'
import type { TechnicianProfile } from '../types/technicians'

export default function TechnicianDetailPage({ own = false }: { own?: boolean }) {
  const workspace = useOutletContext<Workspace>()
  const { technicianId = '' } = useParams()
  return (
    <Detail
      key={JSON.stringify([workspace.company.id, technicianId, own, workspace.roles])}
      workspace={workspace}
      id={technicianId}
      own={own}
    />
  )
}
function Detail({ workspace, id, own }: { workspace: Workspace; id: string; own: boolean }) {
  const copy = useTechnicianCopy()
  const { session } = useAuth()
  const companyId = workspace.company.id
  const load = useCallback(
    (signal: AbortSignal) =>
      own ? technicianApi.me(companyId, signal) : technicianApi.get(companyId, id, signal),
    [companyId, id, own],
  )
  const { resource, reload } = useRemoteResource(
    JSON.stringify([session.user?.id, companyId, id, own]),
    load,
  )
  if (own && resource.status === 'error' && resource.failure.status === 404)
    return (
      <>
        <PageHeader title={copy.myProfile} />
        <AuthAlert tone="info">{copy.noOwnProfile}</AuthAlert>
      </>
    )
  return (
    <>
      {canViewTechnicians(workspace) && (
        <Link className="management-link" to={techniciansPath(companyId)}>
          ← {copy.back}
        </Link>
      )}
      <RemotePanel resource={resource} retry={reload}>
        {(profile) => <ProfileDetail workspace={workspace} profile={profile} reload={reload} />}
      </RemotePanel>
    </>
  )
}

function ProfileDetail({
  workspace,
  profile,
  reload,
}: {
  workspace: Workspace
  profile: TechnicianProfile
  reload: () => void
}) {
  const copy = useTechnicianCopy()
  const companyId = workspace.company.id
  const manage = canManageTechnicians(workspace) && profile.can_manage
  const privateView = manage || profile.membership_id === workspace.membership_id
  return (
    <>
      <PageHeader
        title={profile.name}
        description={copy.profile}
        actions={
          manage && (
            <Link
              className="auth-button auth-button--secondary"
              to={technicianPath(companyId, profile.id) + '/edit'}
            >
              {copy.edit}
            </Link>
          )
        }
      />
      {!profile.membership_eligible && (
        <AuthAlert tone="info">{copy.membershipIneligible}</AuthAlert>
      )}
      <div className="technician-detail-grid">
        <section className="management-surface technician-section">
          <div className="management-section-header">
            <h2>{copy.profile}</h2>
            <TechnicianBadges profile={profile} />
          </div>
          <dl className="technician-info">
            {profile.email && (
              <>
                <dt>{copy.email}</dt>
                <dd>{profile.email}</dd>
              </>
            )}
            <dt>{copy.specialization}</dt>
            <dd>{profile.specialization || '—'}</dd>
            <dt>{copy.skills}</dt>
            <dd>
              <div className="management-roles">
                {profile.skills.length
                  ? profile.skills.map((skill) => <Badge key={skill}>{skill}</Badge>)
                  : '—'}
              </div>
            </dd>
            <dt>{copy.phone}</dt>
            <dd>{profile.work_phone || '—'}</dd>
            <dt>{copy.timezone}</dt>
            <dd>{profile.timezone}</dd>
            {profile.deactivation_reason && manage && (
              <>
                <dt>{copy.reason}</dt>
                <dd>{profile.deactivation_reason}</dd>
              </>
            )}
          </dl>
        </section>
        {manage && <StatusPanel companyId={companyId} profile={profile} reload={reload} />}
      </div>
      <WorkingHoursLoader companyId={companyId} profile={profile} manage={manage} />
      <UnavailabilityPanel
        companyId={companyId}
        profile={{ ...profile, can_manage: manage }}
        privateView={privateView}
      />
    </>
  )
}
function WorkingHoursLoader({
  companyId,
  profile,
  manage,
}: {
  companyId: string
  profile: TechnicianProfile
  manage: boolean
}) {
  const { session } = useAuth()
  const id = profile.id
  const [saved, setSaved] = useState(false)
  const load = useCallback(
    (signal: AbortSignal) =>
      technicianApi.availability(companyId, id, { from: '', to: '', status: 'active' }, 1, signal),
    [companyId, id],
  )
  const { resource, reload } = useRemoteResource(
    JSON.stringify([session.user?.id, companyId, id, 'hours']),
    load,
  )
  const copy = useTechnicianCopy()
  return (
    <>
      {saved && <AuthAlert tone="success">{copy.saved}</AuthAlert>}
      <RemotePanel resource={resource} retry={reload}>
        {({ working_hours, timezone }) => (
          <WorkingHoursPanel
            companyId={companyId}
            id={id}
            hours={working_hours}
            timezone={timezone}
            manage={manage}
            onUpdated={() => {
              setSaved(true)
              reload()
            }}
          />
        )}
      </RemotePanel>
    </>
  )
}
function StatusPanel({
  companyId,
  profile,
  reload,
}: {
  companyId: string
  profile: TechnicianProfile
  reload: () => void
}) {
  const copy = useTechnicianCopy()
  const { pending, failure, run } = useAuthAction()
  const active = profile.status === 'active'
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const reason = field(new FormData(event.currentTarget), 'reason')
    if (active && !reason) return
    void run(async () => {
      if (active) await technicianApi.deactivate(companyId, profile.id, reason)
      else await technicianApi.reactivate(companyId, profile.id)
      reload()
    })
  }
  return (
    <section className="management-surface technician-section">
      <h2>{copy.status}</h2>
      <p className="request-muted">{copy.deactivateHint}</p>
      <TechnicianError
        failure={failure}
        conflict={active ? copy.deactivateConflict : copy.reactivateConflict}
      />
      <form className="technician-section" onSubmit={submit}>
        {active ? (
          <>
            <RequestTextArea
              name="reason"
              label={copy.reason}
              required
              maxLength={2000}
              rows={3}
              disabled={pending}
              error={invalid(failure, 'reason', copy.invalidField)}
            />
            <button type="submit" className="management-danger-button" disabled={pending}>
              {copy.deactivate}
            </button>
          </>
        ) : (
          <AuthButton type="submit" pending={pending} disabled={!profile.membership_eligible}>
            {copy.reactivate}
          </AuthButton>
        )}
      </form>
    </section>
  )
}
