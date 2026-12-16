import { invalid } from '../utils/technicianErrors'
import { useCallback, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useOutletContext, useParams } from 'react-router'
import { AuthButton, AuthField } from '@/features/auth/components/AuthControls'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { useAuthAction } from '@/features/auth/hooks/useAuthAction'
import { PageHeader, Pagination, RemotePanel } from '@/features/companies/components/CompanyUi'
import { useRemoteResource } from '@/features/companies/hooks/useRemoteResource'
import type { Workspace } from '@/features/companies/types/companies'
import { RequestTextArea } from '@/features/service-requests/components/RequestUi'
import { field } from '@/features/service-requests/utils/requestForm'
import { technicianApi } from '../api/technicianApi'
import { TechnicianError } from '../components/TechnicianUi'
import { useTechnicianCopy } from '../hooks/useTechnicianCopy'
import { technicianPath, techniciansPath } from '../types/technicians'
import type { EligibleMember, TechnicianProfile } from '../types/technicians'
import { profileInput, validSkills } from '../utils/technicianForm'

export default function TechnicianFormPage() {
  const { technicianId } = useParams()
  const workspace = useOutletContext<Workspace>()
  const companyId = workspace.company.id
  return technicianId ? (
    <EditProfile key={companyId + ':' + technicianId} companyId={companyId} id={technicianId} />
  ) : (
    <ProfileForm key={companyId} companyId={companyId} />
  )
}
function EditProfile({ companyId, id }: { companyId: string; id: string }) {
  const { session } = useAuth()
  const load = useCallback(
    (signal: AbortSignal) => technicianApi.get(companyId, id, signal),
    [companyId, id],
  )
  const { resource, reload } = useRemoteResource(
    JSON.stringify([session.user?.id, companyId, id]),
    load,
  )
  return (
    <RemotePanel resource={resource} retry={reload}>
      {(profile) => <ProfileForm companyId={companyId} profile={profile} />}
    </RemotePanel>
  )
}
function MemberPicker({
  companyId,
  selected,
  onSelect,
  disabled,
}: {
  companyId: string
  selected: EligibleMember | null
  onSelect: (member: EligibleMember | null) => void
  disabled: boolean
}) {
  const copy = useTechnicianCopy()
  const { session } = useAuth()
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const load = useCallback(
    (signal: AbortSignal) => technicianApi.eligibleMembers(companyId, search, page, signal),
    [companyId, search, page],
  )
  const { resource, reload } = useRemoteResource(
    JSON.stringify([session.user?.id, companyId, search, page]),
    load,
  )
  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSearch(field(new FormData(event.currentTarget), 'search'))
    setPage(1)
  }
  return (
    <section className="management-surface technician-section">
      <h2>{copy.member}</h2>
      <p className="request-muted">{copy.memberHint}</p>
      <form className="request-picker-search" onSubmit={apply}>
        <AuthField
          name="search"
          label={copy.searchMember}
          type="search"
          maxLength={100}
          disabled={disabled}
        />
        <AuthButton type="submit" variant="secondary" disabled={disabled}>
          {copy.filter}
        </AuthButton>
      </form>
      <RemotePanel resource={resource} retry={reload}>
        {({ items, pagination }) => (
          <>
            <label className="request-select-label">
              {copy.chooseMember}
              <select
                value={selected?.id ?? ''}
                disabled={disabled}
                onChange={(event) =>
                  onSelect(
                    items.find((member) => member.id === event.target.value) ??
                      (selected?.id === event.target.value ? selected : null),
                  )
                }
              >
                <option value="">{copy.chooseMember}</option>
                {selected && !items.some((member) => member.id === selected.id) && (
                  <option value={selected.id}>{selected.name}</option>
                )}
                {items.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.name}
                    {member.email ? ` — ${member.email}` : ''}
                  </option>
                ))}
              </select>
            </label>
            {items.length === 0 && (
              <>
                <p className="request-muted">{copy.noMembers}</p>
                <div className="management-actions">
                  <Link
                    className="management-link"
                    to={`/app/workspaces/${encodeURIComponent(companyId)}/members`}
                  >
                    {copy.team}
                  </Link>
                  <Link
                    className="management-link"
                    to={`/app/workspaces/${encodeURIComponent(companyId)}/invitations`}
                  >
                    {copy.invitations}
                  </Link>
                </div>
              </>
            )}
            <Pagination metadata={pagination} setPage={setPage} />
          </>
        )}
      </RemotePanel>
      {selected && (
        <p className="request-muted">
          {selected.name} {selected.email}
        </p>
      )}
    </section>
  )
}
function ProfileForm({ companyId, profile }: { companyId: string; profile?: TechnicianProfile }) {
  const copy = useTechnicianCopy()
  const navigate = useNavigate()
  const [selected, setSelected] = useState<EligibleMember | null>(null)
  const { pending, failure, run, showValidationErrors } = useAuthAction()
  const back = profile ? technicianPath(companyId, profile.id) : techniciansPath(companyId)
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const input = profileInput(new FormData(event.currentTarget))
    if (!validSkills(input.skills)) {
      showValidationErrors({ skills: [copy.skillsHint] })
      return
    }
    const membershipId = selected?.id
    if (!profile && !membershipId) return
    void run(async () => {
      const updated = profile
        ? await technicianApi.update(companyId, profile.id, input)
        : await technicianApi.create(companyId, { ...input, membership_id: membershipId ?? '' })
      void navigate(technicianPath(companyId, updated.id), { replace: true })
    })
  }
  return (
    <>
      <Link className="management-link" to={back}>
        ← {copy.cancel}
      </Link>
      <PageHeader title={profile ? copy.edit : copy.create} />
      <div className="technician-form-stack">
        {!profile && (
          <MemberPicker
            companyId={companyId}
            selected={selected}
            onSelect={setSelected}
            disabled={pending}
          />
        )}
        <form className="management-surface technician-section" onSubmit={submit}>
          <h2>{profile ? profile.name : copy.profile}</h2>
          <TechnicianError failure={failure} conflict={copy.profileConflict} />
          <AuthField
            name="specialization"
            label={copy.specialization}
            defaultValue={profile?.specialization ?? ''}
            maxLength={120}
            disabled={pending}
            error={invalid(failure, 'specialization', copy.invalidField)}
          />
          <RequestTextArea
            name="skills"
            label={copy.skills}
            defaultValue={profile?.skills.join('\n') ?? ''}
            rows={4}
            maxLength={1700}
            disabled={pending}
            error={invalid(failure, 'skills', copy.skillsHint)}
          />
          <p className="auth-hint">{copy.skillsHint}</p>
          <AuthField
            name="work_phone"
            label={copy.phone}
            type="tel"
            defaultValue={profile?.work_phone ?? ''}
            maxLength={50}
            disabled={pending}
            error={invalid(failure, 'work_phone', copy.invalidField)}
          />
          <AuthField
            name="timezone"
            label={copy.timezone}
            hint={copy.timezoneHint}
            defaultValue={profile?.timezone ?? 'Europe/Berlin'}
            maxLength={64}
            required
            disabled={pending}
            error={invalid(failure, 'timezone', copy.invalidField)}
          />
          <div className="management-actions">
            <AuthButton type="submit" pending={pending} disabled={!profile && !selected}>
              {profile ? copy.save : copy.create}
            </AuthButton>
            <Link className="auth-button auth-button--secondary" to={back}>
              {copy.cancel}
            </Link>
          </div>
        </form>
      </div>
    </>
  )
}
