import { invalid } from '../utils/technicianErrors'
import { useCallback, useState } from 'react'
import type { FormEvent } from 'react'
import { AuthButton, AuthField } from '@/features/auth/components/AuthControls'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { useAuthAction } from '@/features/auth/hooks/useAuthAction'
import { Badge, Pagination, RemotePanel } from '@/features/companies/components/CompanyUi'
import { useRemoteResource } from '@/features/companies/hooks/useRemoteResource'
import { RequestTextArea } from '@/features/service-requests/components/RequestUi'
import { field } from '@/features/service-requests/utils/requestForm'
import { technicianApi } from '../api/technicianApi'
import { useTechnicianCopy } from '../hooks/useTechnicianCopy'
import { periodKinds } from '../types/technicians'
import type {
  AvailabilityFilters,
  PeriodKind,
  TechnicianProfile,
  UnavailabilityPeriod,
} from '../types/technicians'
import { localTimestamp } from '../utils/technicianForm'
import { TechnicianError } from './TechnicianUi'

export function UnavailabilityPanel({
  companyId,
  profile,
  privateView,
}: {
  companyId: string
  profile: TechnicianProfile
  privateView: boolean
}) {
  const copy = useTechnicianCopy()
  const { session } = useAuth()
  const [filters, setFilters] = useState<AvailabilityFilters>({
    from: '',
    to: '',
    status: 'active',
  })
  const [page, setPage] = useState(1)
  const [editor, setEditor] = useState<'new' | UnavailabilityPeriod | null>(null)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const action = useAuthAction()
  const { pending, failure, run, showValidationErrors } = action
  const id = profile.id
  const load = useCallback(
    (signal: AbortSignal) => technicianApi.availability(companyId, id, filters, page, signal),
    [companyId, id, filters, page],
  )
  const { resource, reload } = useRemoteResource(
    JSON.stringify([session.user?.id, companyId, id, filters, page]),
    load,
  )
  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const status = field(form, 'status')
    setFilters({
      from: field(form, 'from'),
      to: field(form, 'to'),
      status: privateView
        ? status === 'active' || status === 'cancelled'
          ? status
          : ''
        : 'active',
    })
    setPage(1)
    setConfirmId(null)
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const kind = field(form, 'kind') as PeriodKind
    const input = {
      kind,
      starts_at: field(form, 'starts_at'),
      ends_at: field(form, 'ends_at'),
      reason: field(form, 'reason') || null,
    }
    if (!periodKinds.includes(kind) || !input.starts_at || input.starts_at >= input.ends_at) {
      showValidationErrors({ ends_at: [copy.periodError] })
      return
    }
    void run(async () => {
      if (editor === 'new') await technicianApi.createPeriod(companyId, id, input)
      else if (editor) await technicianApi.updatePeriod(companyId, id, editor.id, input)
      setEditor(null)
      setPage(1)
      reload()
    })
  }
  function cancelPeriod(period: UnavailabilityPeriod) {
    if (confirmId !== period.id) {
      setConfirmId(period.id)
      return
    }
    void run(async () => {
      await technicianApi.cancelPeriod(companyId, id, period.id)
      setConfirmId(null)
      setEditor(null)
      setPage(1)
      reload()
    })
  }
  const editing = editor && editor !== 'new' ? editor : null
  return (
    <section className="management-surface technician-section">
      <header className="management-section-header">
        <h2>{copy.availability}</h2>
        {profile.can_manage && (
          <AuthButton
            type="button"
            disabled={pending || editor !== null}
            onClick={() => {
              setEditor('new')
              setConfirmId(null)
            }}
          >
            {copy.addPeriod}
          </AuthButton>
        )}
      </header>
      <p className="request-muted">
        {copy.availabilityHint} ({profile.timezone})
      </p>
      <TechnicianError failure={failure} conflict={copy.periodConflict} />
      {profile.can_manage && editor !== null && (
        <form
          className="technician-editor technician-section"
          key={editing?.id ?? 'new'}
          onSubmit={submit}
        >
          <h3>{editing ? copy.editPeriod : copy.addPeriod}</h3>
          <label className="request-select-label">
            {copy.kind}
            <select name="kind" defaultValue={editing?.kind ?? 'unavailable'} disabled={pending}>
              {periodKinds.map((kind) => (
                <option key={kind} value={kind}>
                  {copy.kinds[kind]}
                </option>
              ))}
            </select>
          </label>
          <div className="technician-date-fields">
            <AuthField
              label={copy.startsAt}
              name="starts_at"
              type="datetime-local"
              step={60}
              defaultValue={editing?.starts_at ?? ''}
              required
              disabled={pending}
              error={invalid(failure, 'starts_at', copy.periodError)}
            />
            <AuthField
              label={copy.endsAt}
              name="ends_at"
              type="datetime-local"
              step={60}
              defaultValue={editing?.ends_at ?? ''}
              required
              disabled={pending}
              error={invalid(failure, 'ends_at', copy.periodError)}
            />
          </div>
          <RequestTextArea
            label={copy.reasonOptional}
            name="reason"
            defaultValue={editing?.reason ?? ''}
            maxLength={500}
            rows={3}
            disabled={pending}
            error={invalid(failure, 'reason', copy.invalidField)}
          />
          <div className="management-actions">
            <AuthButton type="submit" pending={pending}>
              {copy.savePeriod}
            </AuthButton>
            <AuthButton
              type="button"
              variant="secondary"
              disabled={pending}
              onClick={() => setEditor(null)}
            >
              {copy.cancel}
            </AuthButton>
          </div>
        </form>
      )}
      <form
        className="technician-period-filters"
        onSubmit={apply}
        onReset={() => {
          setFilters({ from: '', to: '', status: 'active' })
          setPage(1)
          setConfirmId(null)
        }}
      >
        <AuthField label={copy.from} name="from" type="date" disabled={pending} />
        <AuthField label={copy.to} name="to" type="date" disabled={pending} />
        {privateView && (
          <label className="request-select-label">
            {copy.periodStatus}
            <select name="status" defaultValue="active" disabled={pending}>
              <option value="">{copy.allStatuses}</option>
              <option value="active">{copy.active}</option>
              <option value="cancelled">{copy.cancelled}</option>
            </select>
          </label>
        )}
        <div className="management-actions">
          <AuthButton type="submit" variant="secondary" disabled={pending}>
            {copy.apply}
          </AuthButton>
          <AuthButton type="reset" variant="secondary" disabled={pending}>
            {copy.reset}
          </AuthButton>
        </div>
      </form>
      <RemotePanel resource={resource} retry={reload}>
        {({ unavailability }) => (
          <>
            {unavailability.items.length === 0 && <p className="request-muted">{copy.noPeriods}</p>}
            <ul className="technician-periods">
              {unavailability.items.map((period) => (
                <li key={period.id}>
                  <div>
                    <div className="management-roles">
                      <strong>{copy.kinds[period.kind]}</strong>
                      <Badge tone={period.status === 'cancelled' ? 'neutral' : 'warning'}>
                        {copy[period.status]}
                      </Badge>
                    </div>
                    <p>
                      <time dateTime={period.starts_at}>{localTimestamp(period.starts_at)}</time> –{' '}
                      <time dateTime={period.ends_at}>{localTimestamp(period.ends_at)}</time> (
                      {period.timezone})
                    </p>
                    {period.reason && privateView && (
                      <p className="technician-reason">{period.reason}</p>
                    )}
                  </div>
                  {profile.can_manage && period.status === 'active' && (
                    <div className="management-actions">
                      {period.timezone === profile.timezone && (
                        <AuthButton
                          type="button"
                          variant="secondary"
                          disabled={pending || editor !== null}
                          onClick={() => {
                            setEditor(period)
                            setConfirmId(null)
                          }}
                        >
                          {copy.editPeriod}
                        </AuthButton>
                      )}
                      <button
                        type="button"
                        className="management-danger-button"
                        disabled={pending || editor !== null}
                        onClick={() => cancelPeriod(period)}
                      >
                        {confirmId === period.id ? copy.confirmCancel : copy.cancelPeriod}
                      </button>
                      {confirmId === period.id && (
                        <AuthButton
                          type="button"
                          variant="secondary"
                          disabled={pending}
                          onClick={() => setConfirmId(null)}
                        >
                          {copy.cancel}
                        </AuthButton>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
            <Pagination
              metadata={unavailability.pagination}
              setPage={(next) => {
                setPage(next)
                setConfirmId(null)
              }}
            />
          </>
        )}
      </RemotePanel>
    </section>
  )
}
