import { ArrowRight, Search } from 'lucide-react'
import { useCallback, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useOutletContext, useParams, useSearchParams } from 'react-router'
import { AuthAlert, AuthButton, AuthField } from '@/features/auth/components/AuthControls'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { PageHeader, Pagination, RemotePanel } from '@/features/companies/components/CompanyUi'
import { useRemoteResource } from '@/features/companies/hooks/useRemoteResource'
import type { Workspace } from '@/features/companies/types/companies'
import { field } from '@/features/service-requests/utils/requestForm'
import { workOrderApi } from '@/features/work-orders/api/workOrderApi'
import { workOrderPath, workOrdersPath } from '@/features/work-orders/types/workOrders'
import { reportApi } from '../api/reportApi'
import { ReportEditor } from '../components/ReportEditor'
import { useReportCopy } from '../hooks/useReportCopy'
import {
  canReportOrder,
  canWriteReports,
  newReportPath,
  reportPath,
  reportOpen,
  reportsPath,
} from '../types/workReports'

export default function ReportFormPage() {
  const workspace = useOutletContext<Workspace>()
  const { reportId } = useParams()
  const [params] = useSearchParams()
  const orderId = params.get('order') ?? ''
  if (!canWriteReports(workspace))
    return <Navigate to={reportsPath(workspace.company.id)} replace />
  if (reportId)
    return (
      <EditReport
        key={workspace.company.id + reportId}
        companyId={workspace.company.id}
        reportId={reportId}
      />
    )
  if (orderId)
    return (
      <CreateReport key={workspace.company.id + orderId} workspace={workspace} orderId={orderId} />
    )
  return <OrderPicker key={workspace.company.id} workspace={workspace} />
}
function OrderPicker({ workspace }: { workspace: Workspace }) {
  const copy = useReportCopy()
  const { session } = useAuth()
  const companyId = workspace.company.id
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const load = useCallback(
    (signal: AbortSignal) =>
      workOrderApi.list(
        companyId,
        { search, status: 'in_progress', scope: 'mine', requestId: '' },
        page,
        signal,
      ),
    [companyId, search, page],
  )
  const { resource, reload } = useRemoteResource(
    JSON.stringify([session.user?.id, companyId, search, page]),
    load,
  )
  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSearch(field(new FormData(event.currentTarget), 'search'))
    setPage(1)
  }
  return (
    <>
      <Link to={reportsPath(companyId)} className="management-link">
        ← {copy.myReports}
      </Link>
      <PageHeader title={copy.create} description={copy.selectOrder} />
      <section className="management-surface">
        <form className="customer-filters work-order-parent-picker" onSubmit={apply}>
          <AuthField name="search" label={copy.searchOrder} type="search" maxLength={100} />
          <AuthButton type="submit">
            <Search size={17} aria-hidden="true" />
            {copy.filter}
          </AuthButton>
        </form>
        <RemotePanel resource={resource} retry={reload}>
          {({ items, pagination }) => {
            const ready = items.filter((item) => canReportOrder(workspace, item))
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
                      <Link to={newReportPath(companyId, item.id)}>
                        <span>
                          <strong>{item.title}</strong>
                          <small>
                            {item.contact_name} · {item.city}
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
function CreateReport({ workspace, orderId }: { workspace: Workspace; orderId: string }) {
  const copy = useReportCopy()
  const { session } = useAuth()
  const companyId = workspace.company.id
  const load = useCallback(
    async (signal: AbortSignal) => {
      const order = await workOrderApi.get(companyId, orderId, signal)
      const open = await reportApi.list(
        companyId,
        { search: '', status: '', scope: 'mine', workOrderId: orderId },
        1,
        signal,
      )
      return { order, open: open.items.find((item) => reportOpen(item.status)) ?? null }
    },
    [companyId, orderId],
  )
  const { resource, reload } = useRemoteResource(
    JSON.stringify([session.user?.id, companyId, orderId]),
    load,
  )
  return (
    <>
      <Link to={workOrderPath(companyId, orderId)} className="management-link">
        ← {copy.viewOrder}
      </Link>
      <PageHeader title={copy.create} />
      <RemotePanel resource={resource} retry={reload}>
        {({ order, open }) => (
          <>
            <section className="management-surface report-order-context">
              <h2>{order.title}</h2>
              <p>
                {order.contact_name} · {order.city}
              </p>
            </section>
            {open ? (
              <>
                <AuthAlert tone="info">{copy.existingReport}</AuthAlert>
                <Link
                  to={reportPath(companyId, open.id)}
                  className="auth-button auth-button--secondary"
                >
                  {copy.openReport}
                </Link>
              </>
            ) : canReportOrder(workspace, order) ? (
              <ReportEditor companyId={companyId} orderId={orderId} />
            ) : (
              <AuthAlert tone="info">{copy.orderNotReady}</AuthAlert>
            )}
          </>
        )}
      </RemotePanel>
    </>
  )
}
function EditReport({ companyId, reportId }: { companyId: string; reportId: string }) {
  const copy = useReportCopy()
  const { session } = useAuth()
  const load = useCallback(
    (signal: AbortSignal) => reportApi.get(companyId, reportId, signal),
    [companyId, reportId],
  )
  const { resource, reload } = useRemoteResource(
    JSON.stringify([session.user?.id, companyId, reportId]),
    load,
  )
  return (
    <>
      <Link to={reportPath(companyId, reportId)} className="management-link">
        ← {copy.report}
      </Link>
      <PageHeader title={copy.edit} />
      <RemotePanel resource={resource} retry={reload}>
        {(record) => (
          <>
            <section className="management-surface report-order-context">
              <h2>{record.work_order_title}</h2>
              <p>
                {copy.revision}: {record.version}
              </p>
            </section>
            {record.available_actions.includes('update') ? (
              <ReportEditor
                companyId={companyId}
                orderId={record.work_order_id}
                existing={record}
                key={record.id + record.version}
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
