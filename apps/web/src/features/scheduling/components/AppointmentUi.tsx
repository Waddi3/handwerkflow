import { AuthAlert } from '@/features/auth/components/AuthControls'
import { Badge } from '@/features/companies/components/CompanyUi'
import { useCompanyCopy } from '@/features/companies/hooks/useCompanyCopy'
import { companyErrorMessage } from '@/features/companies/utils/companyErrors'
import type { ApiFailure } from '@/shared/lib/api/errors'
import { usePreferences } from '@/shared/hooks/usePreferences'
import { useSchedulingCopy } from '../hooks/useSchedulingCopy'
import type { AppointmentStatus, PublicAppointment } from '../types/appointments'
import { timeLabel } from '../utils/calendarDates'

export function AppointmentBadge({ status }: { status: AppointmentStatus }) {
  const copy = useSchedulingCopy()
  return <Badge tone={status === 'scheduled' ? 'success' : 'danger'}>{copy.statuses[status]}</Badge>
}
export function AppointmentTime({
  appointment,
  timezone,
  full = false,
}: {
  appointment: PublicAppointment
  timezone?: string
  full?: boolean
}) {
  const { locale } = usePreferences()
  return <span>{timeLabel(appointment, locale, timezone ?? appointment.timezone, full)}</span>
}
export function AppointmentError({
  failure,
  cancellation = false,
}: {
  failure: ApiFailure | null
  cancellation?: boolean
}) {
  const copy = useSchedulingCopy()
  const common = useCompanyCopy()
  if (!failure) return null
  return (
    <AuthAlert>
      {failure.status === 409
        ? cancellation
          ? copy.cancelConflict
          : copy.conflict
        : companyErrorMessage(failure, common)}
    </AuthAlert>
  )
}
export function PublicAppointments({ items }: { items: PublicAppointment[] }) {
  const copy = useSchedulingCopy()
  if (!items.length) return null
  return (
    <section className="public-appointments">
      <h2>{copy.publicAppointments}</h2>
      <ul>
        {items.map((item, index) => (
          <li key={`${item.starts_at}:${item.ends_at}:${index}`}>
            <AppointmentBadge status={item.status} />
            <strong>
              <AppointmentTime appointment={item} full />
            </strong>
            <span className="request-muted">{item.timezone}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
