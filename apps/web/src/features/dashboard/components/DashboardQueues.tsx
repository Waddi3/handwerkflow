import { RequestBadge, RequestDate } from '@/features/service-requests/components/RequestUi'
import { requestPath, requestsPath } from '@/features/service-requests/types/serviceRequests'
import { AppointmentTime } from '@/features/scheduling/components/AppointmentUi'
import { appointmentPath, calendarPath } from '@/features/scheduling/types/appointments'
import { WorkOrderBadge } from '@/features/work-orders/components/WorkOrderUi'
import { workOrderPath, workOrdersPath } from '@/features/work-orders/types/workOrders'
import { ReportBadge } from '@/features/work-reports/components/ReportUi'
import { reportPath, reportsPath } from '@/features/work-reports/types/workReports'

import { useDashboardCopy } from '../hooks/useDashboardCopy'
import type {
  DashboardAppointment,
  DashboardReport,
  DashboardRequest,
  DashboardWorkOrder,
} from '../types/dashboard'
import { QueuePanel, QueueRow } from './DashboardUi'

interface QueueProps<T> {
  companyId: string
  items: T[]
  count: number
  title: string
  hint?: string
}

export function RequestQueue({
  companyId,
  items,
  count,
  title,
  hint,
}: QueueProps<DashboardRequest>) {
  const copy = useDashboardCopy()
  return (
    <QueuePanel
      title={title}
      hint={hint}
      count={count}
      itemCount={items.length}
      link={requestsPath(companyId)}
      linkLabel={copy.viewRequests}
      empty={copy.noRequests}
    >
      {items.map((item) => (
        <QueueRow
          key={item.id}
          to={requestPath(companyId, item.id)}
          title={item.subject}
          metadata={<RequestDate value={item.created_at} />}
          badge={<RequestBadge status={item.status} />}
        />
      ))}
    </QueuePanel>
  )
}

export function WorkOrderQueue({
  companyId,
  items,
  count,
  title,
  hint,
}: QueueProps<DashboardWorkOrder>) {
  const copy = useDashboardCopy()
  return (
    <QueuePanel
      title={title}
      hint={hint}
      count={count}
      itemCount={items.length}
      link={workOrdersPath(companyId)}
      linkLabel={copy.viewOrders}
      empty={copy.noOrders}
    >
      {items.map((item) => (
        <QueueRow
          key={item.id}
          to={workOrderPath(companyId, item.id)}
          title={item.title}
          metadata={<RequestDate value={item.created_at} />}
          badge={<WorkOrderBadge status={item.status} />}
        />
      ))}
    </QueuePanel>
  )
}

export function ReportQueue({ companyId, items, count, title, hint }: QueueProps<DashboardReport>) {
  const copy = useDashboardCopy()
  return (
    <QueuePanel
      title={title}
      hint={hint}
      count={count}
      itemCount={items.length}
      link={reportsPath(companyId)}
      linkLabel={copy.viewReports}
      empty={copy.noReports}
    >
      {items.map((item) => (
        <QueueRow
          key={item.id}
          to={reportPath(companyId, item.id)}
          title={item.work_order_title ?? copy.unknownOrder}
          metadata={
            <>
              {item.technician_name} · <RequestDate value={item.updated_at} />
            </>
          }
          badge={<ReportBadge status={item.status} />}
        />
      ))}
    </QueuePanel>
  )
}

export function AppointmentQueue({
  companyId,
  items,
  count,
  showTechnician,
}: {
  companyId: string
  items: DashboardAppointment[]
  count: number
  showTechnician: boolean
}) {
  const copy = useDashboardCopy()
  return (
    <QueuePanel
      title={copy.nextAppointments}
      hint={copy.appointmentHint}
      count={count}
      itemCount={items.length}
      link={calendarPath(companyId)}
      linkLabel={copy.viewCalendar}
      empty={copy.noAppointments}
    >
      {items.map((item) => (
        <QueueRow
          key={item.id}
          to={appointmentPath(companyId, item.id)}
          title={item.work_order_title ?? copy.unknownOrder}
          metadata={
            <span className="dashboard-appointment-meta">
              <AppointmentTime appointment={{ ...item, status: 'scheduled' }} full />
              <span>
                {item.timezone}
                {showTechnician ? ` · ${item.technician_name}` : ''}
              </span>
            </span>
          }
        />
      ))}
    </QueuePanel>
  )
}
