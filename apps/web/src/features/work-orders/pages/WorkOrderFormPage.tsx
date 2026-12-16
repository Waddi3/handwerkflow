import { ArrowRight, Search } from 'lucide-react'
import { useCallback, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Link,
  Navigate,
  useNavigate,
  useOutletContext,
  useParams,
  useSearchParams,
} from 'react-router'

import { AuthAlert, AuthButton, AuthField } from '@/features/auth/components/AuthControls'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { useAuthAction } from '@/features/auth/hooks/useAuthAction'
import { PageHeader, Pagination, RemotePanel } from '@/features/companies/components/CompanyUi'
import { useCompanyCopy } from '@/features/companies/hooks/useCompanyCopy'
import { useRemoteResource } from '@/features/companies/hooks/useRemoteResource'
import type { Workspace } from '@/features/companies/types/companies'
import { serviceRequestApi } from '@/features/service-requests/api/serviceRequestApi'
import { RequestBadge, RequestTextArea } from '@/features/service-requests/components/RequestUi'
import { useRequestCopy } from '@/features/service-requests/hooks/useRequestCopy'
import { requestPath } from '@/features/service-requests/types/serviceRequests'
import { field } from '@/features/service-requests/utils/requestForm'

import { workOrderApi } from '../api/workOrderApi'
import { useWorkOrderCopy } from '../hooks/useWorkOrderCopy'
import {
  canManageWorkOrders,
  eligibleParent,
  newWorkOrderPath,
  workOrderPath,
  workOrdersPath,
} from '../types/workOrders'
import type { WorkOrderInput } from '../types/workOrders'
import { orderError, orderFieldError, orderInput } from '../utils/workOrderForm'

export default function WorkOrderFormPage() {
  const workspace = useOutletContext<Workspace>()
  const { orderId } = useParams()
  const [params] = useSearchParams()
  const requestId = params.get('request') ?? ''
  const companyId = workspace.company.id
  if (!canManageWorkOrders(workspace)) return <Navigate to={workOrdersPath(companyId)} replace />
  if (orderId)
    return <EditOrder key={`${companyId}:${orderId}`} companyId={companyId} orderId={orderId} />
  if (requestId)
    return (
      <CreateOrder key={`${companyId}:${requestId}`} companyId={companyId} requestId={requestId} />
    )
  return <ParentPicker key={companyId} companyId={companyId} />
}

function ParentPicker({ companyId }: { companyId: string }) {
  const copy = useWorkOrderCopy()
  const requestCopy = useRequestCopy()
  const { session } = useAuth()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<'accepted' | 'in_progress'>('accepted')
  const [page, setPage] = useState(1)
  const load = useCallback(
    (signal: AbortSignal) =>
      serviceRequestApi.list(companyId, { search, status, source: '' }, page, signal),
    [companyId, search, status, page],
  )
  const { resource, reload } = useRemoteResource(
    JSON.stringify([session.user?.id, companyId, search, status, page]),
    load,
  )

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setSearch(field(data, 'search'))
    setStatus(field(data, 'status') === 'in_progress' ? 'in_progress' : 'accepted')
    setPage(1)
  }

  return (
    <>
      <Link className="management-link" to={workOrdersPath(companyId)}>
        ← {copy.workOrders}
      </Link>
      <PageHeader title={copy.create} description={copy.parentRequired} />
      <section className="management-surface work-order-picker-surface">
        <header className="management-section-header">
          <h2>{copy.selectParent}</h2>
        </header>
        <form className="customer-filters work-order-parent-picker" onSubmit={apply}>
          <AuthField label={copy.searchParent} name="search" type="search" maxLength={100} />
          <label className="request-select-label">
            {copy.status}
            <select name="status" defaultValue="accepted">
              <option value="accepted">{requestCopy.statuses.accepted}</option>
              <option value="in_progress">{requestCopy.statuses.in_progress}</option>
            </select>
          </label>
          <AuthButton type="submit">
            <Search size={17} aria-hidden="true" />
            {copy.filter}
          </AuthButton>
        </form>
        <RemotePanel resource={resource} retry={reload}>
          {({ items, pagination }) => (
            <>
              {items.length === 0 && <p className="management-empty">{copy.noParents}</p>}
              <ul className="work-order-picker-list">
                {items.map((item) => (
                  <li key={item.id}>
                    <Link to={newWorkOrderPath(companyId, item.id)}>
                      <span>
                        <strong>{item.subject}</strong>
                        <small>
                          {item.contact_name} · {item.reference}
                        </small>
                      </span>
                      <RequestBadge status={item.status} />
                      <ArrowRight size={18} aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
              <Pagination metadata={pagination} setPage={setPage} />
            </>
          )}
        </RemotePanel>
      </section>
    </>
  )
}

function CreateOrder({ companyId, requestId }: { companyId: string; requestId: string }) {
  const copy = useWorkOrderCopy()
  const { session } = useAuth()
  const load = useCallback(
    (signal: AbortSignal) => serviceRequestApi.get(companyId, requestId, signal),
    [companyId, requestId],
  )
  const { resource, reload } = useRemoteResource(
    JSON.stringify([session.user?.id, companyId, requestId]),
    load,
  )
  return (
    <>
      <Link className="management-link" to={newWorkOrderPath(companyId)}>
        ← {copy.selectParent}
      </Link>
      <PageHeader title={copy.create} />
      <RemotePanel resource={resource} retry={reload}>
        {(parent) =>
          eligibleParent(parent.status) && parent.customer_id && parent.customer_address_id ? (
            <>
              <section className="management-surface work-order-parent-filter">
                <div>
                  <h2>{copy.parent}</h2>
                  <strong>{parent.subject}</strong>
                  <p className="request-muted">{parent.contact_name}</p>
                </div>
                <RequestBadge status={parent.status} />
                <Link className="management-link" to={requestPath(companyId, parent.id)}>
                  {copy.viewParent}
                </Link>
              </section>
              <OrderForm
                companyId={companyId}
                initial={{ title: parent.subject, description: parent.description }}
                requestId={parent.id}
              />
            </>
          ) : (
            <AuthAlert tone="info">{copy.parentNotReady}</AuthAlert>
          )
        }
      </RemotePanel>
    </>
  )
}

function EditOrder({ companyId, orderId }: { companyId: string; orderId: string }) {
  const copy = useWorkOrderCopy()
  const { session } = useAuth()
  const load = useCallback(
    (signal: AbortSignal) => workOrderApi.get(companyId, orderId, signal),
    [companyId, orderId],
  )
  const { resource, reload } = useRemoteResource(
    JSON.stringify([session.user?.id, companyId, orderId]),
    load,
  )
  return (
    <>
      <Link className="management-link" to={workOrderPath(companyId, orderId)}>
        ← {copy.workOrder}
      </Link>
      <RemotePanel resource={resource} retry={reload}>
        {(record) => (
          <>
            <PageHeader title={copy.edit} description={record.reference} />
            {record.editable ? (
              <OrderForm companyId={companyId} initial={record} orderId={record.id} />
            ) : (
              <AuthAlert tone="info">{copy.readOnly}</AuthAlert>
            )}
          </>
        )}
      </RemotePanel>
    </>
  )
}

function OrderForm({
  companyId,
  initial,
  requestId,
  orderId,
}: {
  companyId: string
  initial: WorkOrderInput
  requestId?: string
  orderId?: string
}) {
  const copy = useWorkOrderCopy()
  const common = useCompanyCopy()
  const navigate = useNavigate()
  const { pending, failure, run, showValidationErrors } = useAuthAction()

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const input = orderInput(new FormData(event.currentTarget))
    if (!input.title || !input.description) {
      showValidationErrors({
        ...(!input.title ? { title: [copy.invalidField] } : {}),
        ...(!input.description ? { description: [copy.invalidField] } : {}),
      })
      return
    }
    if (!orderId && !requestId) return
    void run(async () => {
      const updated = orderId
        ? await workOrderApi.update(companyId, orderId, input)
        : await workOrderApi.create(companyId, { ...input, service_request_id: requestId ?? '' })
      void navigate(workOrderPath(companyId, updated.id), { replace: true })
    })
  }

  return (
    <section className="management-surface management-form-surface">
      {failure && <AuthAlert>{orderError(failure, copy, common)}</AuthAlert>}
      <form className="management-form" onSubmit={submit}>
        <fieldset disabled={pending}>
          <AuthField
            label={copy.title}
            name="title"
            required
            maxLength={200}
            defaultValue={initial.title}
            error={orderFieldError(failure, 'title', copy)}
          />
          <RequestTextArea
            label={copy.description}
            name="description"
            rows={6}
            required
            maxLength={5000}
            defaultValue={initial.description}
            error={orderFieldError(failure, 'description', copy)}
          />
          <div className="management-actions">
            <AuthButton type="submit" pending={pending}>
              {orderId ? copy.save : copy.create}
            </AuthButton>
            <Link
              className="auth-button auth-button--secondary"
              to={orderId ? workOrderPath(companyId, orderId) : workOrdersPath(companyId)}
            >
              {copy.cancel}
            </Link>
          </div>
        </fieldset>
      </form>
    </section>
  )
}
