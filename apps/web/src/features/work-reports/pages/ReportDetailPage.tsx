import { sandbox } from '@/features/demo/visit'
import { FilePenLine, RefreshCw } from 'lucide-react'
import { useCallback, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useOutletContext, useParams } from 'react-router'
import { AuthAlert, AuthButton } from '@/features/auth/components/AuthControls'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { useAuthAction } from '@/features/auth/hooks/useAuthAction'
import { PageHeader, RemotePanel } from '@/features/companies/components/CompanyUi'
import { useRemoteResource } from '@/shared/hooks/useRemoteResource'
import type { Workspace } from '@/features/companies/types/companies'
import { RequestDate, RequestTextArea } from '@/features/service-requests/components/RequestUi'
import { requestPath } from '@/features/service-requests/types/serviceRequests'
import { workOrderPath } from '@/features/work-orders/types/workOrders'
import { ReportAttachments } from '../components/ReportAttachments'
import { reportApi } from '../api/reportApi'
import { ReportBadge, ReportContent, ReportError } from '../components/ReportUi'
import { useReportCopy } from '../hooks/useReportCopy'
import {
  canReviewReports,
  canWriteReports,
  requiresReviewReason,
  reportPath,
  reportsPath,
} from '../types/workReports'
import type { ReportTransition, WorkReport } from '../types/workReports'
import { reportFieldError } from '../utils/reportForm'

export default function ReportDetailPage() {
  const workspace = useOutletContext<Workspace>()
  const { reportId = '' } = useParams()
  return (
    <ReportLoader
      key={workspace.company.id + ':' + reportId}
      workspace={workspace}
      reportId={reportId}
    />
  )
}

function ReportLoader({ workspace, reportId }: { workspace: Workspace; reportId: string }) {
  const copy = useReportCopy()
  const { session } = useAuth()
  const companyId = workspace.company.id
  const [changed, setChanged] = useState(false)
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
      <Link className="management-link" to={reportsPath(companyId)}>
        ← {canReviewReports(workspace) ? copy.reports : copy.myReports}
      </Link>
      {changed && <AuthAlert tone="success">{copy.updated}</AuthAlert>}
      <RemotePanel resource={resource} retry={reload}>
        {(record) => (
          <ReportDetail
            workspace={workspace}
            record={record}
            onRefresh={() => {
              setChanged(false)
              reload()
            }}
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

function ReportDetail({
  workspace,
  record,
  onRefresh,
  onUpdated,
}: {
  workspace: Workspace
  record: WorkReport
  onRefresh: () => void
  onUpdated: () => void
}) {
  const copy = useReportCopy()
  const companyId = workspace.company.id
  const manager = canReviewReports(workspace)
  const attachmentAction = useAuthAction()
  const reviewAction = useAuthAction()
  const busy = attachmentAction.pending || reviewAction.pending
  const actions = record.available_actions.filter(
    (action): action is ReportTransition => action !== 'update',
  )
  return (
    <>
      <PageHeader
        title={record.work_order_title}
        description={copy.report + ' · ' + record.id}
        actions={
          <>
            <ReportBadge status={record.status} />
            <AuthButton type="button" variant="secondary" onClick={onRefresh} disabled={busy}>
              <RefreshCw size={17} aria-hidden="true" />
              {copy.refresh}
            </AuthButton>
            {!busy && canWriteReports(workspace) && record.available_actions.includes('update') && (
              <Link
                className="auth-button auth-button--primary"
                to={reportPath(companyId, record.id) + '/edit'}
              >
                <FilePenLine size={17} aria-hidden="true" />
                {copy.edit}
              </Link>
            )}
          </>
        }
      />
      <div className="management-actions">
        <Link className="management-link" to={workOrderPath(companyId, record.work_order_id)}>
          {copy.viewOrder}
        </Link>
        {manager && (
          <Link className="management-link" to={requestPath(companyId, record.service_request_id)}>
            {copy.viewRequest}
          </Link>
        )}
      </div>
      <div className="report-detail-grid">
        <section className="management-surface report-details">
          <header className="management-section-header">
            <h2>{copy.report}</h2>
            <span>
              {copy.revision}: {record.version}
            </span>
          </header>
          <dl className="report-facts">
            <dt>{copy.technician}</dt>
            <dd>{record.technician_name}</dd>
            <dt>{copy.createdAt}</dt>
            <dd>
              <RequestDate value={record.created_at} />
            </dd>
            <dt>{copy.submittedAt}</dt>
            <dd>
              <RequestDate value={record.submitted_at} />
            </dd>
            <dt>{copy.reviewer}</dt>
            <dd>{record.reviewer_name || '—'}</dd>
            <dt>{copy.reviewedAt}</dt>
            <dd>
              <RequestDate value={record.reviewed_at} />
            </dd>
            {record.review_reason && (
              <>
                <dt>{copy.reviewReason}</dt>
                <dd className="request-prewrap">{record.review_reason}</dd>
              </>
            )}
          </dl>
          <ReportContent record={record} />
        </section>
        <section className="management-surface report-review-panel">
          <header className="management-section-header">
            <h2>{copy.status}</h2>
            <ReportBadge status={record.status} />
          </header>
          {actions.length ? (
            <ReviewForm
              key={record.version}
              companyId={companyId}
              record={record}
              actions={actions}
              onUpdated={onUpdated}
              action={reviewAction}
              disabled={attachmentAction.pending}
            />
          ) : (
            <p className="request-muted">{copy.readOnly}</p>
          )}
        </section>
      </div>
      {!sandbox && (
        <ReportAttachments
          companyId={companyId}
          reportId={record.id}
          version={record.version}
          canEdit={canWriteReports(workspace) && record.available_actions.includes('update')}
          action={attachmentAction}
          disabled={reviewAction.pending}
          onUpdated={onUpdated}
          onRefresh={onRefresh}
        />
      )}
      <section className="management-surface report-history request-history">
        <header className="management-section-header">
          <h2>{copy.history}</h2>
        </header>
        <ol className="request-timeline">
          {[...(record.history ?? [])].reverse().map((item, index) => (
            <li key={index}>
              <div className="report-event-header">
                <strong>{copy.events[item.action]}</strong>
                <RequestDate value={item.created_at} />
              </div>
              <div className="management-actions">
                {item.previous && (
                  <>
                    <ReportBadge status={item.previous.status} />
                    <span aria-hidden="true">→</span>
                  </>
                )}
                <ReportBadge status={item.current.status} />
              </div>
              <p className="request-muted">
                {copy.revision}: {item.current.version} · {item.actor_name || '—'}
              </p>
              {item.reason && <p className="request-prewrap">{item.reason}</p>}
              {item.previous && (
                <details>
                  <summary>
                    {copy.previous} ({item.previous.version})
                  </summary>
                  <ReportContent record={item.previous} />
                </details>
              )}
              <details>
                <summary>
                  {copy.current} ({item.current.version})
                </summary>
                <ReportContent record={item.current} />
              </details>
            </li>
          ))}
        </ol>
      </section>
    </>
  )
}

function ReviewForm({
  companyId,
  record,
  actions,
  onUpdated,
  action,
  disabled,
}: {
  companyId: string
  record: WorkReport
  actions: ReportTransition[]
  onUpdated: () => void
  action: ReturnType<typeof useAuthAction>
  disabled: boolean
}) {
  const copy = useReportCopy()
  const [selected, setSelected] = useState<ReportTransition | ''>('')
  const { pending, failure, run, showValidationErrors } = action
  const noTime = selected === 'submit' && record.total_minutes <= 0
  const required = selected !== '' && requiresReviewReason(selected)
  const hint =
    selected === 'approve'
      ? record.outcome === 'completed'
        ? copy.approveFinalHint
        : copy.approveProgressHint
      : selected === 'submit'
        ? copy.submitHint
        : selected === 'request_changes'
          ? copy.changesHint
          : selected === 'void'
            ? copy.voidHint
            : ''
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (disabled || pending || !selected || !actions.includes(selected) || noTime) return
    const reason = String(new FormData(event.currentTarget).get('reason') ?? '').trim()
    if (required && !reason) {
      showValidationErrors({ reason: [copy.invalidField] })
      return
    }
    void run(async () => {
      await reportApi.transition(companyId, record.id, selected, {
        version: record.version,
        reason: reason || null,
      })
      onUpdated()
    })
  }
  return (
    <form className="management-form" onSubmit={submit}>
      <ReportError failure={failure} />
      <label className="request-select-label">
        {copy.selectAction}
        <select
          value={selected}
          disabled={pending || disabled}
          onChange={(event) =>
            setSelected(actions.find((action) => action === event.target.value) ?? '')
          }
        >
          <option value="">{copy.selectAction}</option>
          {actions.map((action) => (
            <option key={action} value={action}>
              {copy.actions[action]}
            </option>
          ))}
        </select>
      </label>
      {selected && (
        <>
          <p className="auth-hint">{hint}</p>
          {selected !== 'submit' && (
            <RequestTextArea
              key={selected}
              name="reason"
              label={required ? copy.reason : copy.optionalReason}
              required={required}
              disabled={pending || disabled}
              maxLength={2000}
              rows={3}
              error={reportFieldError(failure, 'reason', copy.invalidField)}
            />
          )}
          {noTime && <AuthAlert>{copy.timeRequired}</AuthAlert>}
          <AuthButton type="submit" pending={pending} disabled={noTime || disabled}>
            {copy.confirm}: {copy.actions[selected]}
          </AuthButton>
        </>
      )}
    </form>
  )
}
