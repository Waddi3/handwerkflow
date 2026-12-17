import { ResponsiveCell } from '@/shared/components/ui/ResponsiveCell'
import { ClipboardCheck, Plus, Search } from 'lucide-react'
import { useCallback, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router'

import { AuthButton, AuthField } from '@/features/auth/components/AuthControls'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { PageHeader, Pagination, RemotePanel } from '@/features/companies/components/CompanyUi'
import { useRemoteResource } from '@/features/companies/hooks/useRemoteResource'
import type { Workspace } from '@/features/companies/types/companies'
import { RequestDate } from '@/features/service-requests/components/RequestUi'
import { requestPath } from '@/features/service-requests/types/serviceRequests'
import { field } from '@/features/service-requests/utils/requestForm'

import { workOrderApi } from '../api/workOrderApi'
import { WorkOrderBadge } from '../components/WorkOrderUi'
import { useWorkOrderCopy } from '../hooks/useWorkOrderCopy'
import {
  canManageWorkOrders,
  newWorkOrderPath,
  workOrderPath,
  workOrdersPath,
  workOrderStatuses,
} from '../types/workOrders'
import type { WorkOrderFilters, WorkOrderStatus } from '../types/workOrders'

export default function WorkOrderListPage() {
  const workspace = useOutletContext<Workspace>()
  const [params] = useSearchParams()
  const requestId = params.get('request') ?? ''
  return (
    <OrderDirectory
      key={JSON.stringify([workspace.company.id, workspace.roles, requestId])}
      workspace={workspace}
      requestId={requestId}
    />
  )
}

function OrderDirectory({ workspace, requestId }: { workspace: Workspace; requestId: string }) {
  const copy = useWorkOrderCopy()
  const { session } = useAuth()
  const companyId = workspace.company.id
  const canManage = canManageWorkOrders(workspace)
  const dualRole = canManage && workspace.roles.includes('technician')
  const [filters, setFilters] = useState<WorkOrderFilters>({
    search: '',
    status: '',
    scope: canManage ? 'all' : 'mine',
    requestId,
  })
  const [page, setPage] = useState(1)
  const load = useCallback(
    (signal: AbortSignal) => workOrderApi.list(companyId, filters, page, signal),
    [companyId, filters, page],
  )
  const { resource, reload } = useRemoteResource(
    JSON.stringify([session.user?.id, companyId, filters, page]),
    load,
  )

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const status = field(form, 'status')
    setFilters({
      search: field(form, 'search'),
      status: workOrderStatuses.includes(status as WorkOrderStatus)
        ? (status as WorkOrderStatus)
        : '',
      scope: !canManage || (dualRole && field(form, 'scope') === 'mine') ? 'mine' : 'all',
      requestId,
    })
    setPage(1)
  }

  return (
    <>
      <PageHeader
        title={canManage ? copy.workOrders : copy.myOrders}
        description={workspace.company.name}
        actions={
          canManage ? (
            <Link
              className="auth-button auth-button--primary"
              to={newWorkOrderPath(companyId, requestId || undefined)}
            >
              <Plus size={18} aria-hidden="true" />
              {copy.create}
            </Link>
          ) : undefined
        }
      />
      {requestId && (
        <div className="work-order-parent-filter">
          <div>
            <strong>{copy.parentFilter}</strong>
            <p className="request-muted">{requestId}</p>
          </div>
          <div className="management-actions">
            {canManage && (
              <Link className="management-link" to={requestPath(companyId, requestId)}>
                {copy.viewParent}
              </Link>
            )}
            <Link className="management-link" to={workOrdersPath(companyId)}>
              {copy.clearParent}
            </Link>
          </div>
        </div>
      )}
      <section className="management-surface">
        <form
          className={`customer-filters work-order-filters${dualRole ? 'work-order-filters--dual' : ''}`}
          onSubmit={apply}
          onReset={() => {
            setFilters({ search: '', status: '', scope: canManage ? 'all' : 'mine', requestId })
            setPage(1)
          }}
        >
          <AuthField label={copy.search} name="search" type="search" maxLength={100} />
          <label className="request-select-label">
            {copy.status}
            <select name="status" defaultValue="">
              <option value="">{copy.allStatuses}</option>
              {workOrderStatuses.map((status) => (
                <option key={status} value={status}>
                  {copy.statuses[status]}
                </option>
              ))}
            </select>
          </label>
          {dualRole && (
            <label className="request-select-label">
              {copy.workOrders}
              <select name="scope" defaultValue="all">
                <option value="all">{copy.allOrders}</option>
                <option value="mine">{copy.myOrders}</option>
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
              {items.length > 0 ? (
                <div className="management-table-wrap">
                  <table role="table" className="management-table work-order-table">
                    <thead role="rowgroup">
                      <tr role="row">
                        <th role="columnheader" scope="col">
                          {copy.workOrder}
                        </th>
                        <th role="columnheader" scope="col">
                          {copy.customer}
                        </th>
                        <th role="columnheader" scope="col">
                          {copy.technician}
                        </th>
                        <th role="columnheader" scope="col">
                          {copy.status}
                        </th>
                        <th role="columnheader" scope="col">
                          {copy.createdAt}
                        </th>
                        <th role="columnheader" scope="col">
                          {copy.view}
                        </th>
                      </tr>
                    </thead>
                    <tbody role="rowgroup">
                      {items.map((item) => {
                        const path = workOrderPath(companyId, item.id)
                        return (
                          <tr role="row" key={item.id}>
                            <ResponsiveCell label={copy.workOrder}>
                              <Link className="management-company-name" to={path}>
                                <span className="management-company-icon">
                                  <ClipboardCheck size={20} aria-hidden="true" />
                                </span>
                                <span>
                                  <strong>{item.title}</strong>
                                  <small>{item.reference}</small>
                                </span>
                              </Link>
                            </ResponsiveCell>
                            <ResponsiveCell label={copy.customer}>
                              {item.contact_name}
                              <br />
                              <span className="request-muted">{item.city}</span>
                            </ResponsiveCell>
                            <ResponsiveCell label={copy.technician}>
                              {item.assigned_technician?.name ?? copy.unassigned}
                            </ResponsiveCell>
                            <ResponsiveCell label={copy.status}>
                              <WorkOrderBadge status={item.status} />
                            </ResponsiveCell>
                            <ResponsiveCell label={copy.createdAt}>
                              <RequestDate value={item.created_at} />
                            </ResponsiveCell>
                            <ResponsiveCell label={copy.view}>
                              <Link
                                className="management-link"
                                to={path}
                                aria-label={`${copy.view}: ${item.title}`}
                              >
                                {copy.view}
                              </Link>
                            </ResponsiveCell>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="management-empty">
                  <ClipboardCheck size={32} aria-hidden="true" strokeWidth={1.5} />
                  <p>{copy.noOrders}</p>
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
