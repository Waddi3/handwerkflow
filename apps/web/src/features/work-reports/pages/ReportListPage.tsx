import { ResponsiveCell } from '@/shared/components/ui/ResponsiveCell'
import { FileText, Plus, Search, RefreshCw } from 'lucide-react'
import { useCallback, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router'
import { AuthButton, AuthField } from '@/features/auth/components/AuthControls'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { PageHeader, Pagination, RemotePanel } from '@/features/companies/components/CompanyUi'
import { useRemoteResource } from '@/features/companies/hooks/useRemoteResource'
import type { Workspace } from '@/features/companies/types/companies'
import { RequestDate } from '@/features/service-requests/components/RequestUi'
import { field } from '@/features/service-requests/utils/requestForm'
import { workOrderPath } from '@/features/work-orders/types/workOrders'
import { reportApi } from '../api/reportApi'
import { ReportBadge, ReportDuration } from '../components/ReportUi'
import { useReportCopy } from '../hooks/useReportCopy'
import {
  canReviewReports,
  canWriteReports,
  newReportPath,
  reportPath,
  reportsPath,
  reportStatuses,
} from '../types/workReports'
import type { ReportFilters, ReportStatus } from '../types/workReports'

export default function ReportListPage() {
  const workspace = useOutletContext<Workspace>()
  const [params] = useSearchParams()
  const orderId = params.get('order') ?? ''
  return (
    <Directory
      key={JSON.stringify([workspace.company.id, workspace.roles, orderId])}
      workspace={workspace}
      orderId={orderId}
    />
  )
}
function Directory({ workspace, orderId }: { workspace: Workspace; orderId: string }) {
  const copy = useReportCopy()
  const { session } = useAuth()
  const companyId = workspace.company.id
  const manager = canReviewReports(workspace)
  const writer = canWriteReports(workspace)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<ReportStatus | ''>('')
  const [scope, setScope] = useState<'all' | 'mine'>(manager ? 'all' : 'mine')
  const [page, setPage] = useState(1)
  const filters: ReportFilters = { search, status, scope, workOrderId: orderId }
  const load = useCallback(
    (signal: AbortSignal) =>
      reportApi.list(companyId, { search, status, scope, workOrderId: orderId }, page, signal),
    [companyId, search, status, scope, orderId, page],
  )
  const { resource, reload } = useRemoteResource(
    JSON.stringify([session.user?.id, companyId, filters, page]),
    load,
  )
  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setSearch(field(form, 'search'))
    const value = field(form, 'status')
    setStatus(reportStatuses.includes(value as ReportStatus) ? (value as ReportStatus) : '')
    setScope(!manager || (writer && field(form, 'scope') === 'mine') ? 'mine' : 'all')
    setPage(1)
  }
  return (
    <>
      <PageHeader
        title={manager ? copy.reports : copy.myReports}
        description={workspace.company.name}
        actions={
          <>
            <AuthButton type="button" variant="secondary" onClick={reload}>
              <RefreshCw size={17} aria-hidden="true" />
              {copy.refresh}
            </AuthButton>
            {writer && (
              <Link
                className="auth-button auth-button--primary"
                to={newReportPath(companyId, orderId)}
              >
                <Plus size={18} aria-hidden="true" />
                {copy.create}
              </Link>
            )}
          </>
        }
      />
      {orderId && (
        <div className="work-order-parent-filter">
          <div>
            <strong>{copy.orderFilter}</strong>
            <p>
              <Link className="management-link" to={workOrderPath(companyId, orderId)}>
                {copy.viewOrder}
              </Link>
            </p>
          </div>
          <Link to={reportsPath(companyId)} className="management-link">
            {copy.clearFilter}
          </Link>
        </div>
      )}
      <section className="management-surface">
        <form
          className="customer-filters report-filters"
          onSubmit={apply}
          onReset={() => {
            setSearch('')
            setStatus('')
            setScope(manager ? 'all' : 'mine')
            setPage(1)
          }}
        >
          <AuthField name="search" label={copy.search} type="search" maxLength={100} />
          <label className="request-select-label">
            {copy.status}
            <select name="status" defaultValue="">
              <option value="">{copy.allStatuses}</option>
              {reportStatuses.map((item) => (
                <option key={item} value={item}>
                  {copy.statuses[item]}
                </option>
              ))}
            </select>
          </label>
          {manager && writer && (
            <label className="request-select-label">
              {copy.scope}
              <select name="scope" defaultValue="all">
                <option value="all">{copy.allReports}</option>
                <option value="mine">{copy.myReports}</option>
              </select>
            </label>
          )}
          <div className="customer-filter-actions">
            <AuthButton type="submit">
              <Search size={17} aria-hidden="true" />
              {copy.filter}
            </AuthButton>
            <AuthButton type="reset" variant="secondary">
              {copy.reset}
            </AuthButton>
          </div>
        </form>
        <RemotePanel resource={resource} retry={reload}>
          {({ items, pagination }) => (
            <>
              {items.length ? (
                <div className="management-table-wrap">
                  <table role="table" className="management-table report-table">
                    <thead role="rowgroup">
                      <tr role="row">
                        <th role="columnheader" scope="col">
                          {copy.workOrder}
                        </th>
                        <th role="columnheader" scope="col">
                          {copy.technician}
                        </th>
                        <th role="columnheader" scope="col">
                          {copy.outcome}
                        </th>
                        <th role="columnheader" scope="col">
                          {copy.total}
                        </th>
                        <th role="columnheader" scope="col">
                          {copy.status}
                        </th>
                        <th role="columnheader" scope="col">
                          {copy.createdAt}
                        </th>
                      </tr>
                    </thead>
                    <tbody role="rowgroup">
                      {items.map((item) => (
                        <tr role="row" key={item.id}>
                          <ResponsiveCell label={copy.workOrder}>
                            <Link
                              className="management-company-name"
                              to={reportPath(companyId, item.id)}
                            >
                              <span className="management-company-icon">
                                <FileText size={20} aria-hidden="true" />
                              </span>
                              <span>
                                <strong>{item.work_order_title}</strong>
                                <small>{item.summary}</small>
                              </span>
                            </Link>
                          </ResponsiveCell>
                          <ResponsiveCell label={copy.technician}>
                            {item.technician_name}
                          </ResponsiveCell>
                          <ResponsiveCell label={copy.outcome}>
                            {copy.outcomes[item.outcome]}
                          </ResponsiveCell>
                          <ResponsiveCell label={copy.total}>
                            <ReportDuration minutes={item.total_minutes} />
                          </ResponsiveCell>
                          <ResponsiveCell label={copy.status}>
                            <ReportBadge status={item.status} />
                          </ResponsiveCell>
                          <ResponsiveCell label={copy.createdAt}>
                            <RequestDate value={item.created_at} />
                          </ResponsiveCell>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="management-empty">
                  <FileText size={30} aria-hidden="true" />
                  <p>{copy.noReports}</p>
                </div>
              )}
              <Pagination metadata={pagination} setPage={setPage} />
            </>
          )}
        </RemotePanel>
      </section>
    </>
  )
}
