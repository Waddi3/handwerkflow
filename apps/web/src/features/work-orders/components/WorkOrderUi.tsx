import { Badge } from '@/features/companies/components/CompanyUi'

import { useWorkOrderCopy } from '../hooks/useWorkOrderCopy'
import type { WorkOrderStatus } from '../types/workOrders'

export function WorkOrderBadge({ status }: { status: WorkOrderStatus }) {
  const copy = useWorkOrderCopy()
  const tone =
    status === 'cancelled'
      ? 'danger'
      : status === 'on_hold' || status === 'unassigned'
        ? 'warning'
        : status === 'completed'
          ? 'success'
          : 'neutral'
  return <Badge tone={tone}>{copy.statuses[status]}</Badge>
}
