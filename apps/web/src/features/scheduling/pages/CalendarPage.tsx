import { CalendarDays, ChevronLeft, ChevronRight, Plus, RefreshCw } from 'lucide-react'
import { useCallback, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router'
import { AuthAlert, AuthButton, AuthField } from '@/features/auth/components/AuthControls'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { PageHeader, RemotePanel } from '@/features/companies/components/CompanyUi'
import { useRemoteResource } from '@/features/companies/hooks/useRemoteResource'
import type { Workspace } from '@/features/companies/types/companies'
import { field } from '@/features/service-requests/utils/requestForm'
import { workOrderPath } from '@/features/work-orders/types/workOrders'
import { usePreferences } from '@/shared/hooks/usePreferences'
import { appointmentApi } from '../api/appointmentApi'
import { CalendarGrid } from '../components/CalendarGrid'
import { CalendarTechnicianFilter } from '../components/CalendarTechnicianFilter'
import { useSchedulingCopy } from '../hooks/useSchedulingCopy'
import {
  calendarPath,
  calendarViews,
  canManageAppointments,
  newAppointmentPath,
} from '../types/appointments'
import type { AppointmentStatus, CalendarFilters, CalendarView } from '../types/appointments'
import {
  addDays,
  calendarRange,
  dateInZone,
  defaultCalendarTimezone,
  displayDate,
  moveCalendar,
  validCalendarDate,
  validTimezone,
} from '../utils/calendarDates'

export default function CalendarPage() {
  const workspace = useOutletContext<Workspace>()
  const [params] = useSearchParams()
  const orderId = params.get('order') ?? ''
  const date = params.get('date') ?? ''
  const view = params.get('view') ?? ''
  const zone = params.get('timezone') ?? ''
  return (
    <Calendar
      key={JSON.stringify([workspace.company.id, workspace.roles, orderId, date, view, zone])}
      workspace={workspace}
      orderId={orderId}
      initialDate={date}
      initialView={view}
      initialZone={zone}
    />
  )
}
function Calendar({
  workspace,
  orderId,
  initialDate,
  initialView,
  initialZone,
}: {
  workspace: Workspace
  orderId: string
  initialDate: string
  initialView: string
  initialZone: string
}) {
  const copy = useSchedulingCopy()
  const { locale } = usePreferences()
  const { session } = useAuth()
  const companyId = workspace.company.id
  const manager = canManageAppointments(workspace)
  const dual = manager && workspace.roles.includes('technician')
  const [timezone, setTimezone] = useState(
    validTimezone(initialZone) ? initialZone : defaultCalendarTimezone,
  )
  const [anchor, setAnchor] = useState(() =>
    validCalendarDate(initialDate) ? initialDate : dateInZone(new Date(), timezone),
  )
  const [view, setView] = useState<CalendarView>(
    calendarViews.includes(initialView as CalendarView) ? (initialView as CalendarView) : 'week',
  )
  const [status, setStatus] = useState<AppointmentStatus | ''>('scheduled')
  const [scope, setScope] = useState<'all' | 'mine'>(manager ? 'all' : 'mine')
  const [membershipId, setMembershipId] = useState('')
  const [timeError, setTimeError] = useState(false)
  const [dateError, setDateError] = useState(false)
  const range = calendarRange(anchor, view)
  const from = range.from,
    to = range.to
  const filters: CalendarFilters = {
    from,
    to,
    timezone,
    status,
    scope,
    workOrderId: orderId,
    membershipId: scope === 'all' ? membershipId : '',
  }
  const load = useCallback(
    (signal: AbortSignal) =>
      appointmentApi.calendar(
        companyId,
        {
          ...calendarRange(anchor, view),
          timezone,
          status,
          scope,
          workOrderId: orderId,
          membershipId: scope === 'all' ? membershipId : '',
        },
        signal,
      ),
    [companyId, anchor, view, timezone, status, scope, orderId, membershipId],
  )
  const { resource, reload } = useRemoteResource(
    JSON.stringify([session.user?.id, companyId, filters]),
    load,
  )

  function setDate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const value = field(new FormData(event.currentTarget), 'date')
    if (!validCalendarDate(value)) {
      setDateError(true)
      return
    }
    setDateError(false)
    setAnchor(value)
  }
  function applyZone(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const value = field(new FormData(event.currentTarget), 'timezone')
    if (!validTimezone(value)) {
      setTimeError(true)
      return
    }
    setTimeError(false)
    setTimezone(value)
  }
  const title =
    view === 'month'
      ? displayDate(anchor, locale, { month: 'long', year: 'numeric' })
      : view === 'day'
        ? displayDate(anchor, locale, { dateStyle: 'full' })
        : `${displayDate(from, locale, { day: 'numeric', month: 'short', year: 'numeric' })} – ${displayDate(addDays(to, -1), locale, { day: 'numeric', month: 'short', year: 'numeric' })}`
  return (
    <>
      <PageHeader
        title={manager ? copy.calendar : copy.myCalendar}
        description={workspace.company.name}
        actions={
          <>
            <AuthButton type="button" variant="secondary" onClick={reload}>
              <RefreshCw size={17} aria-hidden="true" />
              {copy.refresh}
            </AuthButton>
            {manager && (
              <Link
                className="auth-button auth-button--primary"
                to={newAppointmentPath(companyId, orderId, anchor)}
              >
                <Plus size={18} aria-hidden="true" />
                {copy.newAppointment}
              </Link>
            )}
          </>
        }
      />
      {orderId && (
        <div className="work-order-parent-filter">
          <div>
            <strong>{copy.filteredOrder}</strong>
            <p>
              <Link className="management-link" to={workOrderPath(companyId, orderId)}>
                {orderId}
              </Link>
            </p>
          </div>
          <Link
            className="management-link"
            to={`${calendarPath(companyId)}?date=${encodeURIComponent(anchor)}&view=${view}&timezone=${encodeURIComponent(timezone)}`}
          >
            {copy.clear}
          </Link>
        </div>
      )}
      <section className="management-surface calendar-surface">
        <header className="calendar-toolbar">
          <div className="calendar-navigation">
            <button
              type="button"
              className="calendar-icon-button"
              aria-label={copy.previous}
              onClick={() => setAnchor(moveCalendar(anchor, view, -1))}
            >
              <ChevronLeft size={20} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="calendar-icon-button"
              aria-label={copy.next}
              onClick={() => setAnchor(moveCalendar(anchor, view, 1))}
            >
              <ChevronRight size={20} aria-hidden="true" />
            </button>
            <AuthButton
              type="button"
              variant="secondary"
              onClick={() => setAnchor(dateInZone(new Date(), timezone))}
            >
              {copy.today}
            </AuthButton>
            <h2>
              <CalendarDays size={20} aria-hidden="true" />
              {title}
            </h2>
          </div>
          <div className="calendar-views" aria-label={copy.calendar}>
            {calendarViews.map((item) => (
              <button
                type="button"
                key={item}
                aria-pressed={view === item}
                onClick={() => setView(item)}
              >
                {copy.views[item]}
              </button>
            ))}
          </div>
        </header>
        <div className="calendar-filters">
          <form className="calendar-inline-form" onSubmit={setDate} key={anchor}>
            <AuthField
              label={copy.date}
              name="date"
              type="date"
              defaultValue={anchor}
              required
              error={dateError ? copy.dateInvalid : undefined}
            />
            <AuthButton type="submit" variant="secondary">
              {copy.apply}
            </AuthButton>
          </form>
          <form className="calendar-inline-form" onSubmit={applyZone}>
            <AuthField
              label={copy.timezone}
              name="timezone"
              defaultValue={timezone}
              maxLength={64}
              required
              error={timeError ? copy.timezoneInvalid : undefined}
            />
            <AuthButton type="submit" variant="secondary">
              {copy.apply}
            </AuthButton>
          </form>
          <label className="request-select-label">
            {copy.status}
            <select
              value={status}
              onChange={(e) => {
                const value = e.target.value
                setStatus(value === 'scheduled' || value === 'cancelled' ? value : '')
              }}
            >
              <option value="scheduled">{copy.statuses.scheduled}</option>
              <option value="cancelled">{copy.statuses.cancelled}</option>
              <option value="">{copy.allStatuses}</option>
            </select>
          </label>
          {dual && (
            <label className="request-select-label">
              {copy.scope}
              <select
                value={scope}
                onChange={(e) => setScope(e.target.value === 'mine' ? 'mine' : 'all')}
              >
                <option value="all">{copy.allAppointments}</option>
                <option value="mine">{copy.ownAppointments}</option>
              </select>
            </label>
          )}
          {manager && scope === 'all' && (
            <CalendarTechnicianFilter
              companyId={companyId}
              selected={membershipId}
              onChange={setMembershipId}
            />
          )}
        </div>
        <RemotePanel resource={resource} retry={reload}>
          {({ items, total, truncated }) => (
            <>
              {truncated && (
                <div className="calendar-notice">
                  <AuthAlert tone="info">{copy.partial}</AuthAlert>
                </div>
              )}
              <div className="calendar-count">
                <span>
                  {copy.shown}: {items.length} / {total}
                </span>
                <span>{timezone}</span>
              </div>
              <CalendarGrid
                items={items}
                range={range}
                view={view}
                anchor={anchor}
                timezone={timezone}
                companyId={companyId}
                manager={manager}
                orderId={orderId}
                onDay={(day) => {
                  setAnchor(day)
                  setView('day')
                }}
              />
            </>
          )}
        </RemotePanel>
      </section>
    </>
  )
}
