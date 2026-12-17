import { Plus } from 'lucide-react'
import { Link } from 'react-router'
import { usePreferences } from '@/shared/hooks/usePreferences'
import { useSchedulingCopy } from '../hooks/useSchedulingCopy'
import { appointmentPath, newAppointmentPath } from '../types/appointments'
import type { Appointment, CalendarRange, CalendarView } from '../types/appointments'
import { addDays, dateInZone, displayDate, rangeDays } from '../utils/calendarDates'
import { AppointmentBadge, AppointmentTime } from './AppointmentUi'

export function CalendarGrid({
  items,
  range,
  view,
  anchor,
  timezone,
  companyId,
  manager,
  orderId,
  onDay,
}: {
  items: Appointment[]
  range: CalendarRange
  view: CalendarView
  anchor: string
  timezone: string
  companyId: string
  manager: boolean
  orderId: string
  onDay: (day: string) => void
}) {
  const copy = useSchedulingCopy()
  const { locale } = usePreferences()
  const days = rangeDays(range)
  const today = dateInZone(new Date(), timezone)
  const groups = new Map<string, Appointment[]>()
  for (const appointment of items) {
    const first = dateInZone(appointment.starts_at, timezone)
    const last = dateInZone(new Date(new Date(appointment.ends_at).getTime() - 1), timezone)
    for (
      let day = first < range.from ? range.from : first;
      day <= last && day < range.to;
      day = addDays(day, 1)
    ) {
      const current = groups.get(day) ?? []
      current.push(appointment)
      groups.set(day, current)
    }
  }
  const compact = view === 'week' || view === 'month'
  return (
    <div className={`calendar-board calendar-board--${view}`}>
      {view === 'month' && (
        <div className="calendar-weekdays" aria-hidden="true">
          {days.slice(0, 7).map((day) => (
            <span key={day}>{displayDate(day, locale, { weekday: 'short' })}</span>
          ))}
        </div>
      )}
      <div className={`calendar-day-grid${compact ? 'calendar-day-grid--columns' : ''}`}>
        {days.map((day) => {
          const appointments = groups.get(day) ?? []
          const outside = view === 'month' && day.slice(0, 7) !== anchor.slice(0, 7)
          if (view === 'agenda' && appointments.length === 0) return null
          return (
            <section
              key={day}
              className={`calendar-day${day === today ? 'calendar-day--today' : ''}${outside ? 'calendar-day--outside' : ''}${appointments.length === 0 ? 'calendar-day--empty' : ''}`}
            >
              <header className="calendar-day-header">
                {view === 'day' ? (
                  <h2>
                    {displayDate(day, locale, { weekday: 'long', month: 'long', day: 'numeric' })}
                  </h2>
                ) : (
                  <button
                    type="button"
                    className="calendar-day-button"
                    aria-label={displayDate(day, locale, { dateStyle: 'full' })}
                    onClick={() => onDay(day)}
                  >
                    <span className="calendar-day-weekday">
                      {displayDate(day, locale, { weekday: 'short' })}
                    </span>
                    <span>
                      {displayDate(day, locale, {
                        day: 'numeric',
                        ...(view === 'month' ? {} : { month: 'short' }),
                      })}
                    </span>
                    {view === 'month' && (
                      <span className="calendar-day-month">
                        {displayDate(day, locale, { month: 'short' })}
                      </span>
                    )}
                  </button>
                )}
                {manager && (
                  <Link
                    className="calendar-day-add"
                    to={newAppointmentPath(companyId, orderId, day)}
                    aria-label={`${copy.newAppointment}: ${displayDate(day, locale, { dateStyle: 'full' })}`}
                  >
                    <Plus size={16} aria-hidden="true" />
                  </Link>
                )}
              </header>
              {appointments.length ? (
                <ul className="calendar-events">
                  {appointments.map((appointment) => (
                    <li key={appointment.id}>
                      <Link
                        to={appointmentPath(companyId, appointment.id)}
                        className={`calendar-event calendar-event--${appointment.status}`}
                      >
                        <span className="calendar-event-time">
                          <AppointmentTime appointment={appointment} timezone={timezone} />
                        </span>
                        <strong>{appointment.work_order_title}</strong>
                        <span>{appointment.technician_name}</span>
                        <div className="calendar-event-details">
                          <span>
                            {appointment.contact_name} · {appointment.city}
                          </span>
                          <AppointmentBadge status={appointment.status} />
                        </div>
                        {compact && appointment.status === 'cancelled' && (
                          <span className="calendar-cancelled">{copy.statuses.cancelled}</span>
                        )}
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="calendar-day-empty">{copy.dayEmpty}</p>
              )}
            </section>
          )
        })}
      </div>
      {view === 'agenda' && items.length === 0 && (
        <div className="management-empty">{copy.noAppointments}</div>
      )}
    </div>
  )
}
