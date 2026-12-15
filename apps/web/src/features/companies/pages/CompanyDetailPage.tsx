import { Pencil } from 'lucide-react'
import type { FormEvent } from 'react'
import { Link } from 'react-router'

import { AuthAlert, AuthButton } from '@/features/auth/components/AuthControls'
import { useAuthAction } from '@/features/auth/hooks/useAuthAction'
import { readField } from '@/features/auth/utils/authForm'

import { companyApi } from '../api/companyApi'
import { Badge, LocalDate, PageHeader, RemotePanel } from '../components/CompanyUi'
import { InvitationPanel } from '../components/InvitationPanel'
import { useCompanyCopy } from '../hooks/useCompanyCopy'
import { usePlatformCompany } from '../hooks/usePlatformCompany'
import type { Company } from '../types/companies'
import { companyErrorMessage } from '../utils/companyErrors'

export default function CompanyDetailPage() {
  const { resource, reload } = usePlatformCompany()
  return (
    <RemotePanel resource={resource} retry={reload}>
      {(company) => <CompanyDetails company={company} reload={reload} />}
    </RemotePanel>
  )
}

function CompanyDetails({ company, reload }: { company: Company; reload: () => void }) {
  const copy = useCompanyCopy()
  const { pending, failure, run, showValidationErrors } = useAuthAction()
  const active = company.status === 'active'

  function suspend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const reason = readField(new FormData(event.currentTarget), 'reason').trim()
    if (!reason) {
      showValidationErrors({ reason: [copy.invalidField] })
      return
    }
    if (!window.confirm(copy.suspendConfirm)) return

    void run(async () => {
      await companyApi.suspendCompany(company.id, reason)
      reload()
    })
  }

  function reactivate() {
    void run(async () => {
      await companyApi.reactivateCompany(company.id)
      reload()
    })
  }

  return (
    <>
      <Link className="management-link" to="/platform/companies">
        ← {copy.companies}
      </Link>
      <PageHeader
        title={company.name}
        description={company.slug}
        actions={
          <Link
            className="auth-button auth-button--secondary"
            to={`/platform/companies/${encodeURIComponent(company.id)}/edit`}
          >
            <Pencil size={17} aria-hidden="true" />
            {copy.editCompany}
          </Link>
        }
      />
      <div className="management-detail-grid">
        <section className="management-surface management-facts">
          <header className="management-section-header">
            <h2>{copy.companyDetails}</h2>
            <Badge tone={active ? 'success' : 'warning'}>{copy[company.status]}</Badge>
          </header>
          <dl>
            <dt>{copy.companyName}</dt>
            <dd>{company.name}</dd>
            <dt>{copy.slug}</dt>
            <dd>{company.slug}</dd>
            <dt>{copy.companyEmail}</dt>
            <dd>{company.email}</dd>
            <dt>{copy.phone}</dt>
            <dd>{company.phone || '—'}</dd>
            <dt>{copy.address}</dt>
            <dd>
              {company.street} {company.house_number}
              <br />
              {company.postal_code} {company.city}, {company.country_code}
            </dd>
            {company.suspended_at && (
              <>
                <dt>{copy.latestSuspension}</dt>
                <dd>
                  <LocalDate value={company.suspended_at} />
                  {company.suspension_reason && <p>{company.suspension_reason}</p>}
                </dd>
              </>
            )}
          </dl>
        </section>
        <section className="management-surface management-status-panel">
          <header className="management-section-header">
            <h2>{copy.status}</h2>
            <Badge tone={active ? 'success' : 'warning'}>{copy[company.status]}</Badge>
          </header>
          {failure && <AuthAlert>{companyErrorMessage(failure, copy)}</AuthAlert>}
          {active ? (
            <form className="management-form" onSubmit={suspend}>
              <fieldset disabled={pending}>
                <p>{copy.suspendDescription}</p>
                <label className="management-textarea-label">
                  {copy.suspensionReason}
                  <textarea name="reason" required maxLength={1000} rows={3} />
                </label>
                <button className="management-danger-button" type="submit" disabled={pending}>
                  {copy.suspend}
                </button>
              </fieldset>
            </form>
          ) : (
            <AuthButton type="button" pending={pending} onClick={reactivate}>
              {copy.reactivate}
            </AuthButton>
          )}
        </section>
      </div>
      <InvitationPanel
        key={company.id}
        scope="platform"
        companyId={company.id}
        companyActive={active}
      />
    </>
  )
}
