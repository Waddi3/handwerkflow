import { ArrowRight, Pencil } from 'lucide-react'
import { useCallback, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useOutletContext, useParams } from 'react-router'

import { AuthAlert, AuthButton, AuthField } from '@/features/auth/components/AuthControls'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { useAuthAction } from '@/features/auth/hooks/useAuthAction'
import { PageHeader, RemotePanel } from '@/features/companies/components/CompanyUi'
import { useCompanyCopy } from '@/features/companies/hooks/useCompanyCopy'
import { useRemoteResource } from '@/features/companies/hooks/useRemoteResource'
import type { Workspace } from '@/features/companies/types/companies'
import { customerPath } from '@/features/customers/types/customers'
import { useWorkOrderCopy } from '@/features/work-orders/hooks/useWorkOrderCopy'
import {
  eligibleParent,
  newWorkOrderPath,
  requestWorkOrdersPath,
} from '@/features/work-orders/types/workOrders'

import { serviceRequestApi } from '../api/serviceRequestApi'
import { ContactDetails, RequestBadge, RequestDate, RequestTextArea } from '../components/RequestUi'
import { useRequestCopy } from '../hooks/useRequestCopy'
import { requestPath, requestsPath } from '../types/serviceRequests'
import type { RequestAction, RequestDetails } from '../types/serviceRequests'
import {
  buildTransitionInput,
  needsReason,
  requestError,
  requestFieldError,
} from '../utils/requestForm'

export default function RequestDetailPage() {
  const workspace = useOutletContext<Workspace>()
  const { requestId = '' } = useParams()
  return (
    <RequestLoader
      key={`${workspace.company.id}:${requestId}`}
      companyId={workspace.company.id}
      requestId={requestId}
    />
  )
}

function RequestLoader({ companyId, requestId }: { companyId: string; requestId: string }) {
  const copy = useRequestCopy()
  const { session } = useAuth()
  const [changed, setChanged] = useState(false)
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
      <Link className="management-link" to={requestsPath(companyId)}>
        ← {copy.requests}
      </Link>
      {changed && <AuthAlert tone="success">{copy.changed}</AuthAlert>}
      <RemotePanel resource={resource} retry={reload}>
        {(record) => (
          <RequestDetail
            companyId={companyId}
            record={record}
            clearNotice={() => setChanged(false)}
            onUpdated={() => {
              setChanged(true)
              reload()
            }}
          />
        )}
      </RemotePanel>
    </>
  )
}

function RequestDetail({
  companyId,
  record,
  clearNotice,
  onUpdated,
}: {
  companyId: string
  record: RequestDetails
  clearNotice: () => void
  onUpdated: () => void
}) {
  const copy = useRequestCopy()
  const orderCopy = useWorkOrderCopy()
  const path = requestPath(companyId, record.id)
  return (
    <>
      <PageHeader
        title={record.subject}
        description={record.reference}
        actions={
          record.editable ? (
            <Link className="auth-button auth-button--secondary" to={`${path}/edit`}>
              <Pencil size={17} aria-hidden="true" />
              {record.customer_id ? copy.edit : copy.linkCustomer}
            </Link>
          ) : undefined
        }
      />
      <div className="management-detail-grid">
        <section className="management-surface management-facts">
          <header className="management-section-header">
            <h2>{copy.requestDetails}</h2>
            <RequestBadge status={record.status} />
          </header>
          <dl>
            <dt>{copy.source}</dt>
            <dd>{copy.sources[record.source]}</dd>
            <dt>{copy.createdAt}</dt>
            <dd>
              <RequestDate value={record.created_at} />
            </dd>
            <dt>{copy.description}</dt>
            <dd className="request-prewrap">{record.description}</dd>
          </dl>
          <h2>{copy.contact}</h2>
          <ContactDetails snapshot={record} />
          {record.customer_id && (
            <Link className="management-link" to={customerPath(companyId, record.customer_id)}>
              {copy.linkedRecords} <ArrowRight size={16} aria-hidden="true" className="inline" />
            </Link>
          )}
          {!record.customer_id && record.editable && (
            <AuthAlert tone="info">{copy.linkRequired}</AuthAlert>
          )}
        </section>
        <WorkflowPanel
          companyId={companyId}
          record={record}
          clearNotice={clearNotice}
          onUpdated={onUpdated}
        />
      </div>
      {['accepted', 'in_progress', 'on_hold', 'resolved', 'closed', 'cancelled'].includes(
        record.status,
      ) && (
        <section className="management-surface work-order-parent-filter">
          <h2>{orderCopy.workOrders}</h2>
          <div className="management-actions">
            <Link
              className="auth-button auth-button--secondary"
              to={requestWorkOrdersPath(companyId, record.id)}
            >
              {orderCopy.viewOrders}
            </Link>
            {eligibleParent(record.status) && (
              <Link
                className="auth-button auth-button--primary"
                to={newWorkOrderPath(companyId, record.id)}
              >
                {orderCopy.create}
              </Link>
            )}
          </div>
        </section>
      )}
      <section className="management-surface request-history">
        <header className="management-section-header">
          <h2>{copy.history}</h2>
        </header>
        <ol className="request-timeline">
          {[...record.history].reverse().map((entry, index) => (
            <li key={`${entry.created_at ?? ''}:${entry.action}:${index}`}>
              <div className="request-event-heading">
                <strong>{copy.actions[entry.action]}</strong>
                <RequestDate value={entry.created_at} />
              </div>
              <div className="request-event-status">
                {entry.from_status && (
                  <>
                    <RequestBadge status={entry.from_status} />
                    <ArrowRight size={15} aria-hidden="true" />
                  </>
                )}
                <RequestBadge status={entry.to_status} />
              </div>
              {entry.reason && <p className="request-prewrap">{entry.reason}</p>}
              {entry.expected_resume_date && (
                <small>
                  {copy.expectedResume}: {entry.expected_resume_date}
                </small>
              )}
              <small>
                {entry.actor_id ? `${copy.actor}: ${entry.actor_id}` : copy.publicActor}
              </small>
            </li>
          ))}
        </ol>
      </section>
    </>
  )
}

function WorkflowPanel({
  companyId,
  record,
  clearNotice,
  onUpdated,
}: {
  companyId: string
  record: RequestDetails
  clearNotice: () => void
  onUpdated: () => void
}) {
  const copy = useRequestCopy()
  const common = useCompanyCopy()
  const [action, setAction] = useState<RequestAction | null>(null)
  const { pending, failure, run } = useAuthAction()

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!action || !record.available_actions.includes(action)) return
    const input = buildTransitionInput(new FormData(event.currentTarget), action)
    clearNotice()
    void run(async () => {
      await serviceRequestApi.transition(companyId, record.id, action, input)
      onUpdated()
    })
  }

  return (
    <section className="management-surface management-status-panel request-workflow">
      <header className="management-section-header">
        <h2>{copy.workflow}</h2>
        <RequestBadge status={record.status} />
      </header>
      {record.held_from_status && (
        <p>
          {copy.resumeFrom}: {copy.statuses[record.held_from_status]}
        </p>
      )}
      {record.status === 'accepted' && <p>{copy.awaitingWork}</p>}
      {failure && <AuthAlert>{requestError(failure, copy, common)}</AuthAlert>}
      {record.available_actions.length ? (
        <form className="request-action-form" onSubmit={submit}>
          <label className="request-select-label">
            {copy.selectAction}
            <select
              value={action ?? ''}
              required
              disabled={pending}
              onChange={(event) => {
                const next = event.target.value as RequestAction
                setAction(record.available_actions.includes(next) ? next : null)
              }}
            >
              <option value="">{copy.selectAction}</option>
              {record.available_actions.map((value) => (
                <option value={value} key={value}>
                  {copy.actions[value]}
                </option>
              ))}
            </select>
          </label>
          {action && (
            <fieldset key={action} disabled={pending}>
              <RequestTextArea
                label={needsReason(action) ? copy.reason : copy.reasonOptional}
                name="reason"
                required={needsReason(action)}
                maxLength={2000}
                rows={3}
                error={requestFieldError(failure, 'reason', copy)}
              />
              {action === 'hold' && (
                <AuthField
                  label={copy.expectedResume}
                  name="expected_resume_date"
                  type="date"
                  error={requestFieldError(failure, 'expected_resume_date', copy)}
                />
              )}
              <AuthButton type="submit" pending={pending}>
                {copy.confirmAction}: {copy.actions[action]}
              </AuthButton>
            </fieldset>
          )}
        </form>
      ) : (
        <p>{copy.noActions}</p>
      )}
    </section>
  )
}
