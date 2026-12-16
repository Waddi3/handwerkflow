import { AuthAlert } from '@/features/auth/components/AuthControls'
import { Badge } from '@/features/companies/components/CompanyUi'
import { useCompanyCopy } from '@/features/companies/hooks/useCompanyCopy'
import { companyErrorMessage } from '@/features/companies/utils/companyErrors'
import type { ApiFailure } from '@/shared/lib/api/errors'
import { useReportCopy } from '../hooks/useReportCopy'
import type { ReportSnapshot, ReportStatus } from '../types/workReports'
import { formatDuration } from '../utils/reportForm'

export function ReportBadge({ status }: { status: ReportStatus }) {
  const copy = useReportCopy()
  return (
    <Badge
      tone={
        status === 'approved'
          ? 'success'
          : status === 'voided'
            ? 'danger'
            : status === 'submitted' || status === 'changes_requested'
              ? 'warning'
              : 'neutral'
      }
    >
      {copy.statuses[status]}
    </Badge>
  )
}
export function ReportDuration({ minutes }: { minutes: number }) {
  const copy = useReportCopy()
  return <span>{formatDuration(minutes, copy.hoursUnit, copy.minutesUnit)}</span>
}
export function ReportError({ failure }: { failure: ApiFailure | null }) {
  const copy = useReportCopy()
  const common = useCompanyCopy()
  return failure ? (
    <AuthAlert>
      {failure.status === 409 ? copy.conflict : companyErrorMessage(failure, common)}
    </AuthAlert>
  ) : null
}
export function ReportContent({ record }: { record: ReportSnapshot }) {
  const copy = useReportCopy()
  return (
    <div className="report-content">
      <dl className="report-facts">
        <dt>{copy.outcome}</dt>
        <dd>{copy.outcomes[record.outcome]}</dd>
        <dt>{copy.summary}</dt>
        <dd className="request-prewrap">{record.summary}</dd>
        <dt>{copy.notes}</dt>
        <dd className="request-prewrap">{record.notes || '—'}</dd>
      </dl>
      <h3>
        {copy.timeEntries} · <ReportDuration minutes={record.total_minutes} />
      </h3>
      {record.time_entries.length ? (
        <div className="management-table-wrap">
          <table className="management-table report-entry-table">
            <thead>
              <tr>
                <th scope="col">{copy.timeDate}</th>
                <th scope="col">{copy.timeKind}</th>
                <th scope="col">{copy.minutes}</th>
                <th scope="col">{copy.description}</th>
              </tr>
            </thead>
            <tbody>
              {record.time_entries.map((entry, index) => (
                <tr key={index}>
                  <td>{entry.date}</td>
                  <td>{copy.timeKinds[entry.kind]}</td>
                  <td>{entry.minutes}</td>
                  <td className="request-prewrap">{entry.description || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="request-muted">{copy.noTime}</p>
      )}
      <h3>{copy.materials}</h3>
      {record.materials.length ? (
        <div className="management-table-wrap">
          <table className="management-table report-entry-table">
            <thead>
              <tr>
                <th scope="col">{copy.materialName}</th>
                <th scope="col">{copy.quantity}</th>
                <th scope="col">{copy.unit}</th>
              </tr>
            </thead>
            <tbody>
              {record.materials.map((entry, index) => (
                <tr key={index}>
                  <td className="request-prewrap">{entry.description}</td>
                  <td>{entry.quantity}</td>
                  <td>{entry.unit}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="request-muted">{copy.noMaterials}</p>
      )}
    </div>
  )
}
