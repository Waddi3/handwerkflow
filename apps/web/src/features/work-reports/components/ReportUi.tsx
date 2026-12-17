import { ResponsiveCell } from '@/shared/components/ui/ResponsiveCell'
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
        <div className="management-table-wrap management-entry-table-wrap">
          <table role="table" className="management-table report-entry-table">
            <thead role="rowgroup">
              <tr role="row">
                <th role="columnheader" scope="col">
                  {copy.timeDate}
                </th>
                <th role="columnheader" scope="col">
                  {copy.timeKind}
                </th>
                <th role="columnheader" scope="col">
                  {copy.minutes}
                </th>
                <th role="columnheader" scope="col">
                  {copy.description}
                </th>
              </tr>
            </thead>
            <tbody role="rowgroup">
              {record.time_entries.map((entry, index) => (
                <tr role="row" key={index}>
                  <ResponsiveCell label={copy.timeDate}>{entry.date}</ResponsiveCell>
                  <ResponsiveCell label={copy.timeKind}>
                    {copy.timeKinds[entry.kind]}
                  </ResponsiveCell>
                  <ResponsiveCell label={copy.minutes}>{entry.minutes}</ResponsiveCell>
                  <ResponsiveCell label={copy.description} className="request-prewrap">
                    {entry.description || '—'}
                  </ResponsiveCell>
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
        <div className="management-table-wrap management-entry-table-wrap">
          <table role="table" className="management-table report-entry-table">
            <thead role="rowgroup">
              <tr role="row">
                <th role="columnheader" scope="col">
                  {copy.materialName}
                </th>
                <th role="columnheader" scope="col">
                  {copy.quantity}
                </th>
                <th role="columnheader" scope="col">
                  {copy.unit}
                </th>
              </tr>
            </thead>
            <tbody role="rowgroup">
              {record.materials.map((entry, index) => (
                <tr role="row" key={index}>
                  <ResponsiveCell label={copy.materialName} className="request-prewrap">
                    {entry.description}
                  </ResponsiveCell>
                  <ResponsiveCell label={copy.quantity}>{entry.quantity}</ResponsiveCell>
                  <ResponsiveCell label={copy.unit}>{entry.unit}</ResponsiveCell>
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
