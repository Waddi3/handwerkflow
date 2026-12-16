import { ArrowRight, Search } from 'lucide-react'
import { useCallback, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Link,
  Navigate,
  useNavigate,
  useOutletContext,
  useParams,
  useSearchParams,
} from 'react-router'
import { AuthAlert, AuthButton, AuthField } from '@/features/auth/components/AuthControls'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { useAuthAction } from '@/features/auth/hooks/useAuthAction'
import { PageHeader, Pagination, RemotePanel } from '@/features/companies/components/CompanyUi'
import { useRemoteResource } from '@/features/companies/hooks/useRemoteResource'
import type { Workspace } from '@/features/companies/types/companies'
import { RequestTextArea } from '@/features/service-requests/components/RequestUi'
import { field } from '@/features/service-requests/utils/requestForm'
import { technicianApi } from '@/features/technicians/api/technicianApi'
import { techniciansPath } from '@/features/technicians/types/technicians'
import type { TechnicianProfile } from '@/features/technicians/types/technicians'
import { workOrderApi } from '@/features/work-orders/api/workOrderApi'
import { workOrderPath, workOrdersPath } from '@/features/work-orders/types/workOrders'
import type { WorkOrderSummary } from '@/features/work-orders/types/workOrders'
import { appointmentApi } from '../api/appointmentApi'
import { AppointmentError } from '../components/AppointmentUi'
import { useSchedulingCopy } from '../hooks/useSchedulingCopy'
import {
  appointmentPath,
  calendarPath,
  canManageAppointments,
  newAppointmentPath,
  schedulingReady,
} from '../types/appointments'
import type { Appointment } from '../types/appointments'
import {
  appointmentFieldError,
  appointmentInput,
  localIntervalValid,
} from '../utils/appointmentForm'
import { dateInZone, validCalendarDate } from '../utils/calendarDates'

export default function AppointmentFormPage() {
  const workspace = useOutletContext<Workspace>()
  const companyId = workspace.company.id
  const { appointmentId } = useParams()
  const [params] = useSearchParams()
  const orderId = params.get('order') ?? ''
  const date = params.get('date') ?? ''
  if (!canManageAppointments(workspace)) return <Navigate to={calendarPath(companyId)} replace />
  if (appointmentId)
    return (
      <EditAppointment key={companyId + appointmentId} companyId={companyId} id={appointmentId} />
    )
  if (orderId)
    return (
      <CreateAppointment
        key={companyId + orderId + date}
        companyId={companyId}
        orderId={orderId}
        date={date}
      />
    )
  return <OrderPicker key={companyId + date} companyId={companyId} date={date} />
}
function OrderPicker({ companyId, date }: { companyId: string; date: string }) {
  const copy = useSchedulingCopy()
  const { session } = useAuth()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<'assigned' | 'in_progress'>('assigned')
  const [page, setPage] = useState(1)
  const load = useCallback(
    (signal: AbortSignal) =>
      workOrderApi.list(companyId, { search, status, scope: 'all', requestId: '' }, page, signal),
    [companyId, search, status, page],
  )
  const { resource, reload } = useRemoteResource(
    JSON.stringify([session.user?.id, companyId, search, status, page]),
    load,
  )
  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setSearch(field(form, 'search'))
    setStatus(field(form, 'status') === 'in_progress' ? 'in_progress' : 'assigned')
    setPage(1)
  }
  return (
    <>
      <Link className="management-link" to={calendarPath(companyId)}>
        ← {copy.backToCalendar}
      </Link>
      <PageHeader title={copy.newAppointment} description={copy.pickOrder} />
      <section className="management-surface">
        <form className="customer-filters work-order-parent-picker" onSubmit={apply}>
          <AuthField name="search" label={copy.searchOrder} type="search" maxLength={100} />
          <label className="request-select-label">
            {copy.status}
            <select name="status" defaultValue="assigned">
              <option value="assigned">{copy.orderStatuses.assigned}</option>
              <option value="in_progress">{copy.orderStatuses.in_progress}</option>
            </select>
          </label>
          <AuthButton type="submit">
            <Search size={17} aria-hidden="true" />
            {copy.search}
          </AuthButton>
        </form>
        <RemotePanel resource={resource} retry={reload}>
          {({ items, pagination }) => {
            const ready = items.filter(schedulingReady)
            return (
              <>
                {!ready.length && (
                  <p className="management-empty">
                    {copy.noOrders}{' '}
                    <Link className="management-link" to={workOrdersPath(companyId)}>
                      {copy.workOrders}
                    </Link>
                  </p>
                )}
                <ul className="work-order-picker-list">
                  {ready.map((item) => (
                    <li key={item.id}>
                      <Link to={newAppointmentPath(companyId, item.id, date)}>
                        <span>
                          <strong>{item.title}</strong>
                          <small>
                            {item.contact_name} · {item.assigned_technician?.name}
                          </small>
                        </span>
                        <ArrowRight size={18} aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
                <Pagination metadata={pagination} setPage={setPage} />
              </>
            )
          }}
        </RemotePanel>
      </section>
    </>
  )
}
async function findProfile(companyId: string, order: WorkOrderSummary, signal: AbortSignal) {
  const member = order.assigned_technician
  if (!member) return null
  let last = 1
  for (let page = 1; page <= last; page += 1) {
    signal.throwIfAborted()
    const result = await technicianApi.list(
      companyId,
      { search: member.name, status: 'active' },
      page,
      signal,
    )
    const profile = result.items.find((item) => item.membership_id === member.id)
    if (profile) return profile
    last = Math.min(result.pagination.last_page, 100)
  }
  return null
}
function CreateAppointment({
  companyId,
  orderId,
  date,
}: {
  companyId: string
  orderId: string
  date: string
}) {
  const copy = useSchedulingCopy()
  const { session } = useAuth()
  const load = useCallback(
    async (signal: AbortSignal) => {
      const order = await workOrderApi.get(companyId, orderId, signal)
      return {
        order,
        profile: schedulingReady(order) ? await findProfile(companyId, order, signal) : null,
      }
    },
    [companyId, orderId],
  )
  const { resource, reload } = useRemoteResource(
    JSON.stringify([session.user?.id, companyId, orderId]),
    load,
  )
  return (
    <>
      <Link className="management-link" to={workOrderPath(companyId, orderId)}>
        ← {copy.orderLink}
      </Link>
      <PageHeader title={copy.newAppointment} />
      <RemotePanel resource={resource} retry={reload}>
        {({ order, profile }) => (
          <>
            <section className="management-surface">
              <h2>{order.title}</h2>
              <p>
                {order.contact_name} · {order.city}
              </p>
              <p>
                {copy.technician}: {order.assigned_technician?.name ?? '—'}
              </p>
            </section>
            {!schedulingReady(order) ? (
              <AuthAlert tone="info">{copy.orderNotReady}</AuthAlert>
            ) : profile?.assignable ? (
              <AppointmentForm
                companyId={companyId}
                orderId={orderId}
                profile={profile}
                date={date}
              />
            ) : (
              <>
                <AuthAlert tone="info">{copy.missingProfile}</AuthAlert>
                <Link className="management-link" to={techniciansPath(companyId)}>
                  {copy.technicians}
                </Link>
              </>
            )}
          </>
        )}
      </RemotePanel>
    </>
  )
}
function EditAppointment({ companyId, id }: { companyId: string; id: string }) {
  const copy = useSchedulingCopy()
  const { session } = useAuth()
  const load = useCallback(
    async (signal: AbortSignal) => {
      const appointment = await appointmentApi.get(companyId, id, signal)
      return {
        appointment,
        profile: appointment.can_reschedule
          ? await technicianApi.get(companyId, appointment.technician_id, signal)
          : null,
      }
    },
    [companyId, id],
  )
  const { resource, reload } = useRemoteResource(
    JSON.stringify([session.user?.id, companyId, id]),
    load,
  )
  return (
    <>
      <Link className="management-link" to={appointmentPath(companyId, id)}>
        ← {copy.appointment}
      </Link>
      <PageHeader title={copy.reschedule} />
      <RemotePanel resource={resource} retry={reload}>
        {({ appointment, profile }) => (
          <>
            <section className="management-surface">
              <h2>{appointment.work_order_title}</h2>
              <p>
                {copy.technician}: {appointment.technician_name}
              </p>
            </section>
            {appointment.can_reschedule &&
            profile?.assignable &&
            profile.timezone === appointment.timezone ? (
              <AppointmentForm
                companyId={companyId}
                orderId={appointment.work_order_id}
                profile={profile}
                date=""
                existing={appointment}
              />
            ) : (
              <AuthAlert tone="info">{copy.readOnly}</AuthAlert>
            )}
          </>
        )}
      </RemotePanel>
    </>
  )
}
function AvailabilityPreview({
  companyId,
  profile,
  date,
}: {
  companyId: string
  profile: TechnicianProfile
  date: string
}) {
  const copy = useSchedulingCopy()
  const { session } = useAuth()
  const load = useCallback(
    (signal: AbortSignal) =>
      technicianApi.availability(
        companyId,
        profile.id,
        { from: date, to: date, status: 'active' },
        1,
        signal,
      ),
    [companyId, profile.id, date],
  )
  const { resource } = useRemoteResource(
    JSON.stringify([session.user?.id, companyId, profile.id, date]),
    load,
  )
  if (resource.status === 'error') return <p className="auth-hint">{copy.noAvailability}</p>
  if (resource.status !== 'ready') return null
  return (
    <aside className="appointment-preview">
      <h3>{copy.workingHours}</h3>
      {resource.data.working_hours.length ? (
        <ul>
          {resource.data.working_hours.map((hour) => (
            <li key={hour.weekday + hour.starts_at}>
              {copy.days[hour.weekday - 1]}: {hour.starts_at.slice(0, 5)} –{' '}
              {hour.ends_at.slice(0, 5)}
            </li>
          ))}
        </ul>
      ) : (
        <p>{copy.noHours}</p>
      )}
      <h3>{copy.availability}</h3>
      {resource.data.unavailability.items.length ? (
        <ul>
          {resource.data.unavailability.items.map((period) => (
            <li key={period.id}>
              {period.starts_at.replace('T', ' ')} – {period.ends_at.replace('T', ' ')} (
              {period.timezone})
            </li>
          ))}
        </ul>
      ) : (
        <p>{copy.noAbsences}</p>
      )}
      {resource.data.unavailability.pagination.last_page > 1 && <p>{copy.partial}</p>}
    </aside>
  )
}
function AppointmentForm({
  companyId,
  orderId,
  profile,
  date,
  existing,
}: {
  companyId: string
  orderId: string
  profile: TechnicianProfile
  date: string
  existing?: Appointment
}) {
  const copy = useSchedulingCopy()
  const navigate = useNavigate()
  const { pending, failure, run, showValidationErrors } = useAuthAction()
  const selectedDate = validCalendarDate(date) ? date : dateInZone(new Date(), profile.timezone)
  const [start, setStart] = useState(existing?.local_starts_at ?? selectedDate + 'T08:00')
  const [end, setEnd] = useState(existing?.local_ends_at ?? selectedDate + 'T09:00')
  const previewDate = start.slice(0, 10)
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const input = appointmentInput(form, profile.timezone)
    const reason = field(form, 'reason')
    if (!localIntervalValid(input.starts_at, input.ends_at) || (existing && !reason)) {
      showValidationErrors({
        ...(!localIntervalValid(input.starts_at, input.ends_at)
          ? { starts_at: [copy.invalidTime], ends_at: [copy.invalidTime] }
          : {}),
        ...(existing && !reason ? { reason: [copy.invalidField] } : {}),
      })
      return
    }
    void run(async () => {
      const record = existing
        ? await appointmentApi.reschedule(companyId, existing.id, { ...input, reason })
        : await appointmentApi.create(companyId, { ...input, work_order_id: orderId })
      void navigate(appointmentPath(companyId, record.id), { replace: true })
    })
  }
  return (
    <section className="management-surface management-form-surface appointment-form">
      <AppointmentError failure={failure} />
      <form className="management-form" onSubmit={submit}>
        <fieldset disabled={pending}>
          <div>
            <strong>
              {copy.profileTimezone}: {profile.timezone}
            </strong>
            <p className="auth-hint">{copy.timeHint}</p>
          </div>
          {!profile.has_working_hours && <AuthAlert tone="info">{copy.noHours}</AuthAlert>}
          <div className="appointment-time-fields">
            <AuthField
              name="starts_at"
              label={copy.startsAt}
              type="datetime-local"
              value={start}
              onChange={(event) => setStart(event.target.value)}
              required
              error={appointmentFieldError(failure, 'starts_at', copy.invalidTime)}
            />
            <AuthField
              name="ends_at"
              label={copy.endsAt}
              type="datetime-local"
              value={end}
              onChange={(event) => setEnd(event.target.value)}
              required
              error={appointmentFieldError(failure, 'ends_at', copy.invalidTime)}
            />
          </div>
          {validCalendarDate(previewDate) && (
            <AvailabilityPreview
              key={previewDate}
              companyId={companyId}
              profile={profile}
              date={previewDate}
            />
          )}
          <RequestTextArea
            name="notes"
            label={copy.notes}
            maxLength={2000}
            rows={4}
            defaultValue={existing?.notes ?? ''}
            error={appointmentFieldError(failure, 'notes', copy.invalidField)}
          />
          <div>
            <label className="appointment-checkbox">
              <input
                type="checkbox"
                name="shared_with_customer"
                defaultChecked={existing?.shared_with_customer ?? false}
              />
              {copy.share}
            </label>
            <p className="auth-hint">{copy.shareHint}</p>
          </div>
          {existing && (
            <RequestTextArea
              name="reason"
              label={copy.reason}
              rows={3}
              required
              maxLength={2000}
              error={appointmentFieldError(failure, 'reason', copy.invalidField)}
            />
          )}
          <div className="management-actions">
            <AuthButton type="submit" pending={pending} disabled={!profile.has_working_hours}>
              {existing ? copy.rescheduleSave : copy.save}
            </AuthButton>
            <Link
              className="auth-button auth-button--secondary"
              to={
                existing
                  ? appointmentPath(companyId, existing.id)
                  : newAppointmentPath(companyId, '', date)
              }
            >
              {copy.cancel}
            </Link>
          </div>
        </fieldset>
      </form>
    </section>
  )
}
