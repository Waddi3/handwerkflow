import { CheckCircle2, Copy, ExternalLink } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useParams } from 'react-router'

import {
  AuthAlert,
  AuthButton,
  AuthField,
  AuthHeading,
} from '@/features/auth/components/AuthControls'
import { useAuthAction } from '@/features/auth/hooks/useAuthAction'
import { LoadingPanel } from '@/features/companies/components/CompanyUi'
import { useCompanyCopy } from '@/features/companies/hooks/useCompanyCopy'
import { useRemoteResource } from '@/features/companies/hooks/useRemoteResource'

import { serviceRequestApi } from '../api/serviceRequestApi'
import { CompanyContact, RequestTextArea } from '../components/RequestUi'
import { useRequestCopy } from '../hooks/useRequestCopy'
import type { PublicCompany, PublicReceipt } from '../types/serviceRequests'
import {
  buildPublicInput,
  newSubmissionKey,
  parseTrackingInput,
  requestError,
  requestFieldError,
} from '../utils/requestForm'

export default function PublicRequestPage() {
  const { companySlug = '' } = useParams()
  const copy = useRequestCopy()
  const common = useCompanyCopy()
  const load = useCallback(
    (signal: AbortSignal) => serviceRequestApi.getPublicCompany(companySlug, signal),
    [companySlug],
  )
  const { resource, reload } = useRemoteResource(companySlug, load)

  if (resource.status === 'loading') return <LoadingPanel />
  if (resource.status === 'error')
    return (
      <section className="management-surface request-public-card">
        <AuthHeading title={copy.publicTitle} />
        <AuthAlert>
          {resource.failure.status === 404
            ? copy.publicUnavailable
            : requestError(resource.failure, copy, common)}
        </AuthAlert>
        <AuthButton type="button" variant="secondary" onClick={reload}>
          {common.retry}
        </AuthButton>
      </section>
    )
  return <PublicIntake key={companySlug} company={resource.data} />
}

function PublicIntake({ company }: { company: PublicCompany }) {
  const copy = useRequestCopy()
  const common = useCompanyCopy()
  const { pending, failure, run } = useAuthAction()
  const key = useRef<string | null>(null)
  const [receipt, setReceipt] = useState<PublicReceipt | null>(null)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    void run(async () => {
      if (!key.current) key.current = newSubmissionKey()
      const result = await serviceRequestApi.submitPublic(
        company.slug,
        buildPublicInput(form, key.current),
      )
      setReceipt(result)
    })
  }

  if (receipt)
    return (
      <ReceiptCard
        receipt={receipt}
        onNew={() => {
          key.current = null
          setReceipt(null)
        }}
      />
    )

  return (
    <section className="management-surface request-public-card">
      <p className="request-company-name">{company.name}</p>
      <AuthHeading title={copy.publicTitle} description={copy.publicDescription} />
      {failure && <AuthAlert>{requestError(failure, copy, common, true)}</AuthAlert>}
      <form className="management-form request-public-form" onSubmit={submit}>
        <fieldset disabled={pending}>
          <h2>{copy.contactDetails}</h2>
          <AuthField
            label={copy.contactName}
            name="contact_name"
            autoComplete="name"
            required
            maxLength={255}
            error={requestFieldError(failure, 'contact_name', copy)}
          />
          <div className="management-form-grid">
            <AuthField
              label={copy.email}
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={255}
              error={requestFieldError(failure, 'email', copy)}
            />
            <AuthField
              label={copy.phone}
              name="phone"
              type="tel"
              autoComplete="tel"
              maxLength={50}
              error={requestFieldError(failure, 'phone', copy)}
            />
          </div>
          <h2>{copy.location}</h2>
          <div className="management-form-grid management-address-grid">
            <AuthField
              label={copy.street}
              name="street"
              required
              maxLength={255}
              error={requestFieldError(failure, 'street', copy)}
            />
            <AuthField
              label={copy.houseNumber}
              name="house_number"
              required
              maxLength={20}
              error={requestFieldError(failure, 'house_number', copy)}
            />
          </div>
          <div className="management-form-grid management-city-grid">
            <AuthField
              label={copy.postalCode}
              name="postal_code"
              required
              maxLength={20}
              error={requestFieldError(failure, 'postal_code', copy)}
            />
            <AuthField
              label={copy.city}
              name="city"
              required
              maxLength={255}
              error={requestFieldError(failure, 'city', copy)}
            />
            <AuthField
              label={copy.country}
              name="country_code"
              defaultValue="DE"
              required
              pattern="[A-Za-z]{2}"
              maxLength={2}
              error={requestFieldError(failure, 'country_code', copy)}
            />
          </div>
          <h2>{copy.requestDetails}</h2>
          <AuthField
            label={copy.subject}
            name="subject"
            required
            maxLength={200}
            error={requestFieldError(failure, 'subject', copy)}
          />
          <RequestTextArea
            label={copy.description}
            name="description"
            rows={6}
            required
            maxLength={5000}
            error={requestFieldError(failure, 'description', copy)}
          />
          <AuthButton type="submit" pending={pending}>
            {copy.submit}
          </AuthButton>
        </fieldset>
      </form>
      <CompanyContact name={company.name} email={company.email} phone={company.phone} />
    </section>
  )
}

function ReceiptCard({ receipt, onNew }: { receipt: PublicReceipt; onNew: () => void }) {
  const copy = useRequestCopy()
  const [message, setMessage] = useState<'copied' | 'copyFailed' | null>(null)
  const link = parseTrackingInput(receipt.tracking_path)
  const absolute = link ? new URL(link, window.location.origin).href : ''

  async function copyReceipt() {
    try {
      await navigator.clipboard.writeText(absolute)
      setMessage('copied')
    } catch {
      setMessage('copyFailed')
    }
  }

  return (
    <section className="management-surface request-public-card request-receipt">
      <span className="request-receipt-icon">
        <CheckCircle2 size={32} aria-hidden="true" />
      </span>
      <AuthHeading title={copy.submittedTitle} description={copy.submittedDescription} />
      <div className="request-reference">
        <span>{copy.reference}</span>
        <strong>{receipt.reference}</strong>
      </div>
      {link ? (
        <>
          <AuthField
            label={copy.trackingLink}
            value={absolute}
            readOnly
            onFocus={(event) => event.currentTarget.select()}
          />
          <p className="request-muted">{copy.privateLinkHint}</p>
          {message && (
            <AuthAlert tone={message === 'copied' ? 'success' : 'info'}>{copy[message]}</AuthAlert>
          )}
          <div className="management-actions">
            <AuthButton type="button" variant="secondary" onClick={() => void copyReceipt()}>
              <Copy size={17} aria-hidden="true" />
              {copy.copyLink}
            </AuthButton>
            <Link className="auth-button auth-button--primary" to={link}>
              {copy.track}
              <ExternalLink size={17} aria-hidden="true" />
            </Link>
          </div>
        </>
      ) : (
        <AuthAlert>{copy.invalidToken}</AuthAlert>
      )}
      <button className="management-link request-text-button" type="button" onClick={onNew}>
        {copy.otherRequest}
      </button>
    </section>
  )
}
