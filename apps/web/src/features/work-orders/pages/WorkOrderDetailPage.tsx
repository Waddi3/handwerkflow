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
import {
  ContactDetails,
  RequestBadge,
  RequestDate,
  RequestTextArea,
} from '@/features/service-requests/components/RequestUi'
import { requestPath } from '@/features/service-requests/types/serviceRequests'

import { useSchedulingCopy } from '@/features/scheduling/hooks/useSchedulingCopy'
import {
  newAppointmentPath,
  orderCalendarPath,
  schedulingReady,
} from '@/features/scheduling/types/appointments'

import { useReportCopy } from '@/features/work-reports/hooks/useReportCopy'
import {
  canReportOrder,
  newReportPath,
  orderReportsPath,
} from '@/features/work-reports/types/workReports'

import { workOrderApi } from '../api/workOrderApi'
import { TechnicianAssignment } from '../components/TechnicianAssignment'
import { WorkOrderBadge } from '../components/WorkOrderUi'
import { useWorkOrderCopy } from '../hooks/useWorkOrderCopy'
import {
  canManageWorkOrders,
  requiresReason,
  workOrderPath,
  workOrdersPath,
} from '../types/workOrders'
import type { WorkOrderAction, WorkOrderDetails } from '../types/workOrders'
import { orderError, orderFieldError, transitionInput } from '../utils/workOrderForm'

export default function WorkOrderDetailPage() {
  const workspace = useOutletContext<Workspace>()
  const { orderId = '' } = useParams()
  return (
    <OrderLoader
      key={`${workspace.company.id}:${orderId}`}
      workspace={workspace}
      orderId={orderId}
    />
  )
}

function OrderLoader({ workspace, orderId }: { workspace: Workspace; orderId: string }) {
  const copy = useWorkOrderCopy()
  const { session } = useAuth()
  const companyId = workspace.company.id
  const [changed, setChanged] = useState(false)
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
      <Link className="management-link" to={workOrdersPath(companyId)}>
        ← {canManageWorkOrders(workspace) ? copy.workOrders : copy.myOrders}
      </Link>
      {changed && <AuthAlert tone="success">{copy.changed}</AuthAlert>}
      <RemotePanel resource={resource} retry={reload}>
        {(record) => (
          <OrderDetail
            workspace={workspace}
            record={record}
            onUpdated={() => {
              setChanged(true)
              reload()
            }}
            onRefresh={() => {
              setChanged(false)
              reload()
            }}
          />
        )}
      </RemotePanel>
    </>
  )
}

function OrderDetail({
  workspace,
  record,
  onUpdated,
  onRefresh,
}: {
  workspace: Workspace
  record: WorkOrderDetails
  onUpdated: () => void
  onRefresh: () => void
}) {
  const copy = useWorkOrderCopy()
  const common = useCompanyCopy()
  const companyId = workspace.company.id
  const manager = canManageWorkOrders(workspace)
  const action = useAuthAction()
  const { pending, failure } = action
  const reportCopy = useReportCopy()
  const schedulingCopy = useSchedulingCopy()
  const path = workOrderPath(companyId, record.id)

  return (
    <>
      <PageHeader
        title={record.title}
        description={record.reference}
        actions={
          <>
            <AuthButton type="button" variant="secondary" onClick={onRefresh} disabled={pending}>
              {copy.refresh}
            </AuthButton>
            {manager && record.editable && (
              <Link className="auth-button auth-button--secondary" to={`${path}/edit`}>
                <Pencil size={17} aria-hidden="true" />
                {copy.edit}
              </Link>
            )}
          </>
        }
      />
      {failure && <AuthAlert>{orderError(failure, copy, common)}</AuthAlert>}
      <div className="management-detail-grid">
        <section className="management-surface management-facts">
          <header className="management-section-header">
            <h2>{copy.workOrder}</h2>
            <WorkOrderBadge status={record.status} />
          </header>
          <dl>
            <dt>{copy.technician}</dt>
            <dd>{record.assigned_technician?.name ?? copy.unassigned}</dd>
            <dt>{copy.createdAt}</dt>
            <dd>
              <RequestDate value={record.created_at} />
            </dd>
            <dt>{copy.description}</dt>
            <dd className="request-prewrap">{record.description}</dd>
            <dt>{copy.parent}</dt>
            <dd>
              <div className="work-order-parent-reference">
                <RequestBadge status={record.service_request_status} />
                {manager ? (
                  <Link
                    className="management-link"
                    to={requestPath(companyId, record.service_request_id)}
                  >
                    {copy.viewParent}
                  </Link>
                ) : (
                  <span className="request-muted">{record.service_request_id}</span>
                )}
              </div>
            </dd>
          </dl>
          <h2>{copy.location}</h2>
          <ContactDetails snapshot={record} />
        </section>
        <div className="work-order-side">
          <WorkflowPanel
            workspace={workspace}
            record={record}
            action={action}
            onUpdated={onUpdated}
          />
          {manager && record.can_assign && (
            <TechnicianAssignment
              companyId={companyId}
              record={record}
              action={action}
              onUpdated={onUpdated}
            />
          )}
        </div>
      </div>
      <section className="management-surface">
        <header className="management-section-header">
          <h2>{schedulingCopy.appointments}</h2>
        </header>
        <div className="management-actions">
          <Link
            className="auth-button auth-button--secondary"
            to={orderCalendarPath(companyId, record.id)}
          >
            {schedulingCopy.viewAppointments}
          </Link>
          {manager && schedulingReady(record) && (
            <Link
              className="auth-button auth-button--primary"
              to={newAppointmentPath(companyId, record.id)}
            >
              {schedulingCopy.newAppointment}
            </Link>
          )}
        </div>
      </section>
      <section className="management-surface report-order-panel">
        <header className="management-section-header">
          <h2>{reportCopy.reports}</h2>
        </header>
        <div className="management-actions">
          <Link
            className="auth-button auth-button--secondary"
            to={orderReportsPath(companyId, record.id)}
          >
            {reportCopy.viewReports}
          </Link>
          {canReportOrder(workspace, record) && (
            <Link
              className="auth-button auth-button--primary"
              to={newReportPath(companyId, record.id)}
            >
              {reportCopy.create}
            </Link>
          )}
        </div>
      </section>
      <section className="management-surface request-history">
        <header className="management-section-header">
          <h2>{copy.history}</h2>
        </header>
        <ol className="request-timeline">
          {[...record.history].reverse().map((entry, index) => (
            <li key={`${entry.created_at ?? ''}:${entry.action}:${index}`}>
              <div className="request-event-heading">
                <strong>{copy.events[entry.action]}</strong>
                <RequestDate value={entry.created_at} />
              </div>
              <div className="request-event-status">
                {entry.from_status && (
                  <>
                    <WorkOrderBadge status={entry.from_status} />
                    <ArrowRight size={15} aria-hidden="true" />
                  </>
                )}
                <WorkOrderBadge status={entry.to_status} />
              </div>
              {entry.reason && <p className="request-prewrap">{entry.reason}</p>}
              {entry.expected_resume_date && (
                <small>
                  {copy.expectedResume}: {entry.expected_resume_date}
                </small>
              )}
              {manager && entry.actor_id && (
                <small>
                  {copy.actor}: {entry.actor_id}
                </small>
              )}
              {manager && entry.action === 'reassign' && entry.previous_membership_id && (
                <small>
                  {copy.previousTechnician}: {entry.previous_membership_id}
                </small>
              )}
              {manager &&
                (entry.action === 'assign' || entry.action === 'reassign') &&
                entry.assigned_membership_id && (
                  <small>
                    {copy.newTechnician}: {entry.assigned_membership_id}
                  </small>
                )}
            </li>
          ))}
        </ol>
      </section>
    </>
  )
}

function WorkflowPanel({
  workspace,
  record,
  action,
  onUpdated,
}: {
  workspace: Workspace
  record: WorkOrderDetails
  action: ReturnType<typeof useAuthAction>
  onUpdated: () => void
}) {
  const copy = useWorkOrderCopy()
  const [selected, setSelected] = useState<WorkOrderAction | null>(null)
  const { failure, pending, run, showValidationErrors } = action
  const manager = canManageWorkOrders(workspace)
  const assigned =
    workspace.roles.includes('technician') &&
    record.assigned_technician?.id === workspace.membership_id
  const available = record.available_actions.filter((value) =>
    value === 'start' ? assigned : value === 'cancel' ? manager : manager || assigned,
  )

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selected || !available.includes(selected)) return
    const input = transitionInput(new FormData(event.currentTarget), selected)
    if (requiresReason(selected) && !input.reason) {
      showValidationErrors({ reason: [copy.invalidField] })
      return
    }
    void run(async () => {
      await workOrderApi.transition(workspace.company.id, record.id, selected, input)
      onUpdated()
    })
  }

  return (
    <section className="management-surface management-status-panel request-workflow">
      <header className="management-section-header">
        <h2>{copy.workflow}</h2>
        <WorkOrderBadge status={record.status} />
      </header>
      {record.held_from_status && (
        <p>
          {copy.resumeFrom}: {copy.statuses[record.held_from_status]}
        </p>
      )}
      {record.status === 'in_progress' && <AuthAlert tone="info">{copy.reportPending}</AuthAlert>}
      {available.length > 0 ? (
        <form className="request-action-form" onSubmit={submit}>
          <label className="request-select-label">
            {copy.selectAction}
            <select
              value={selected ?? ''}
              required
              disabled={pending}
              onChange={(event) => {
                const next = event.target.value as WorkOrderAction
                setSelected(available.includes(next) ? next : null)
              }}
            >
              <option value="">{copy.selectAction}</option>
              {available.map((value) => (
                <option key={value} value={value}>
                  {copy.actions[value]}
                </option>
              ))}
            </select>
          </label>
          {selected && (
            <fieldset key={selected} disabled={pending}>
              <RequestTextArea
                label={requiresReason(selected) ? copy.reason : copy.reasonOptional}
                name="reason"
                required={requiresReason(selected)}
                rows={3}
                maxLength={2000}
                error={orderFieldError(failure, 'reason', copy)}
              />
              {selected === 'hold' && (
                <AuthField
                  label={copy.expectedResume}
                  name="expected_resume_date"
                  type="date"
                  error={orderFieldError(failure, 'expected_resume_date', copy)}
                />
              )}
              <AuthButton type="submit" pending={pending}>
                {copy.confirm}: {copy.actions[selected]}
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
