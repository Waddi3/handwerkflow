import { CalendarDays, Pencil } from 'lucide-react'
import { useCallback, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useOutletContext, useParams } from 'react-router'
import { AuthAlert, AuthButton } from '@/features/auth/components/AuthControls'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { useAuthAction } from '@/features/auth/hooks/useAuthAction'
import { PageHeader, RemotePanel } from '@/features/companies/components/CompanyUi'
import { useRemoteResource } from '@/features/companies/hooks/useRemoteResource'
import type { Workspace } from '@/features/companies/types/companies'
import { RequestDate, RequestTextArea } from '@/features/service-requests/components/RequestUi'
import { field } from '@/features/service-requests/utils/requestForm'
import { workOrderPath } from '@/features/work-orders/types/workOrders'
import { appointmentApi } from '../api/appointmentApi'
import { AppointmentBadge, AppointmentError, AppointmentTime } from '../components/AppointmentUi'
import { useSchedulingCopy } from '../hooks/useSchedulingCopy'
import { appointmentPath, calendarPath, canManageAppointments } from '../types/appointments'
import type { Appointment } from '../types/appointments'
import { appointmentFieldError } from '../utils/appointmentForm'

export default function AppointmentDetailPage() {
  const workspace = useOutletContext<Workspace>()
  const { appointmentId = '' } = useParams()
  const { session } = useAuth()
  const copy = useSchedulingCopy()
  const companyId = workspace.company.id
  const load = useCallback(
    (signal: AbortSignal) => appointmentApi.get(companyId, appointmentId, signal),
    [companyId, appointmentId],
  )
  const { resource, reload } = useRemoteResource(
    JSON.stringify([session.user?.id, companyId, appointmentId]),
    load,
  )
  return (
    <>
      <Link
        className="management-link"
        to={
          resource.status === 'ready'
            ? calendarPath(companyId) +
              '?' +
              new URLSearchParams({
                date: resource.data.local_starts_at.slice(0, 10),
                timezone: resource.data.timezone,
              }).toString()
            : calendarPath(companyId)
        }
      >
        ← {copy.backToCalendar}
      </Link>
      <RemotePanel resource={resource} retry={reload}>
        {(record) => (
          <Detail
            key={record.id + record.updated_at}
            companyId={companyId}
            record={record}
            manager={canManageAppointments(workspace)}
            reload={reload}
          />
        )}
      </RemotePanel>
    </>
  )
}
function Detail({
  companyId,
  record,
  manager,
  reload,
}: {
  companyId: string
  record: Appointment
  manager: boolean
  reload: () => void
}) {
  const copy = useSchedulingCopy()
  const { pending, failure, run, showValidationErrors } = useAuthAction()
  const [cancelOpen, setCancelOpen] = useState(false)
  function cancel(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const reason = field(new FormData(event.currentTarget), 'reason')
    if (!reason) {
      showValidationErrors({ reason: [copy.invalidField] })
      return
    }
    void run(async () => {
      await appointmentApi.cancel(companyId, record.id, reason)
      setCancelOpen(false)
      reload()
    })
  }
  return (
    <>
      <PageHeader
        title={record.work_order_title}
        description={copy.appointment}
        actions={
          <>
            <AppointmentBadge status={record.status} />
            {manager && record.can_reschedule && (
              <Link
                className="auth-button auth-button--secondary"
                to={appointmentPath(companyId, record.id) + '/reschedule'}
              >
                <Pencil size={17} aria-hidden="true" />
                {copy.reschedule}
              </Link>
            )}
          </>
        }
      />
      <div className="appointment-detail-grid">
        <section className="management-surface appointment-details">
          <h2>
            <CalendarDays size={20} aria-hidden="true" />
            {copy.appointment}
          </h2>
          <dl>
            <dt>{copy.date}</dt>
            <dd>
              <strong>
                <AppointmentTime appointment={record} full />
              </strong>
            </dd>
            <dt>{copy.profileTimezone}</dt>
            <dd>{record.timezone}</dd>
            <dt>{copy.technician}</dt>
            <dd>{record.technician_name}</dd>
            <dt>{copy.contact}</dt>
            <dd>{record.contact_name}</dd>
            <dt>{copy.location}</dt>
            <dd>
              {record.street} {record.house_number}
              <br />
              {record.postal_code} {record.city}, {record.country_code}
            </dd>
            <dt>{copy.notes}</dt>
            <dd className="appointment-notes">{record.notes || '—'}</dd>
            <dt>{copy.share}</dt>
            <dd>{record.shared_with_customer ? copy.shared : copy.notShared}</dd>
          </dl>
          <Link className="management-link" to={workOrderPath(companyId, record.work_order_id)}>
            {copy.orderLink}
          </Link>
        </section>
        {manager && (
          <section className="management-surface appointment-status-panel">
            <h2>{copy.status}</h2>
            <AppointmentBadge status={record.status} />
            {record.cancellation_reason && (
              <p className="appointment-notes">
                {copy.reason}: {record.cancellation_reason}
              </p>
            )}
            {record.can_cancel ? (
              <>
                <p>{copy.cancelHint}</p>
                {!cancelOpen ? (
                  <AuthButton type="button" variant="secondary" onClick={() => setCancelOpen(true)}>
                    {copy.cancelAppointment}
                  </AuthButton>
                ) : (
                  <form className="management-form" onSubmit={cancel}>
                    <fieldset disabled={pending}>
                      <AppointmentError failure={failure} cancellation />
                      <RequestTextArea
                        label={copy.reason}
                        name="reason"
                        required
                        maxLength={2000}
                        rows={3}
                        error={appointmentFieldError(failure, 'reason', copy.invalidField)}
                      />
                      <div className="management-actions">
                        <button
                          type="submit"
                          className="auth-button appointment-danger"
                          disabled={pending}
                        >
                          {copy.confirmCancellation}
                        </button>
                        <AuthButton
                          type="button"
                          variant="secondary"
                          onClick={() => setCancelOpen(false)}
                        >
                          {copy.cancel}
                        </AuthButton>
                      </div>
                    </fieldset>
                  </form>
                )}
              </>
            ) : (
              <AuthAlert tone="info">{copy.readOnly}</AuthAlert>
            )}
          </section>
        )}
      </div>
      {manager && (
        <section className="management-surface request-history">
          <h2>{copy.history}</h2>
          <ol className="request-timeline">
            {[...(record.history ?? [])].reverse().map((entry, index) => (
              <li key={entry.created_at + ':' + index}>
                <div className="request-event-heading">
                  <strong>{copy.events[entry.action]}</strong>
                  <RequestDate value={entry.created_at} />
                </div>
                {entry.previous && (
                  <p>
                    {copy.from}: <AppointmentTime appointment={entry.previous} full />
                  </p>
                )}
                <p>
                  {copy.to}: <AppointmentTime appointment={entry.current} full />
                </p>
                <p>{entry.current.shared_with_customer ? copy.shared : copy.notShared}</p>
                {entry.reason && (
                  <p className="appointment-notes">
                    {copy.reason}: {entry.reason}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  )
}
