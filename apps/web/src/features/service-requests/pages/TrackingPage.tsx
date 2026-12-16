import { RefreshCw } from 'lucide-react'
import { useCallback, useState } from 'react'
import type { FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router'

import {
  AuthAlert,
  AuthButton,
  AuthField,
  AuthHeading,
} from '@/features/auth/components/AuthControls'
import { LoadingPanel } from '@/features/companies/components/CompanyUi'
import { useCompanyCopy } from '@/features/companies/hooks/useCompanyCopy'
import { useRemoteResource } from '@/features/companies/hooks/useRemoteResource'

import { PublicAppointments } from '@/features/scheduling/components/AppointmentUi'

import { serviceRequestApi } from '../api/serviceRequestApi'
import { CompanyContact, RequestBadge, RequestDate } from '../components/RequestUi'
import { useRequestCopy } from '../hooks/useRequestCopy'
import { parseTrackingInput, requestError, tokenFromHash } from '../utils/requestForm'

export default function TrackingPage() {
  const { hash } = useLocation()
  const token = tokenFromHash(hash)
  return token ? (
    <TrackingDetails key={token} token={token} />
  ) : (
    <TrackingInput invalid={Boolean(hash)} />
  )
}

function TrackingInput({ invalid }: { invalid: boolean }) {
  const copy = useRequestCopy()
  const navigate = useNavigate()
  const [error, setError] = useState(invalid)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const input = new FormData(event.currentTarget).get('token')
    const path = typeof input === 'string' ? parseTrackingInput(input) : null
    if (!path) {
      setError(true)
      return
    }
    void navigate(path, { replace: true })
  }

  return (
    <section className="management-surface request-public-card request-tracking-card">
      <AuthHeading title={copy.trackingTitle} description={copy.trackingDescription} />
      <form className="management-form" onSubmit={submit}>
        <fieldset>
          <AuthField
            label={copy.trackInput}
            name="token"
            autoComplete="off"
            required
            error={error ? copy.invalidToken : undefined}
          />
          <AuthButton type="submit">{copy.track}</AuthButton>
        </fieldset>
      </form>
    </section>
  )
}

function TrackingDetails({ token }: { token: string }) {
  const copy = useRequestCopy()
  const common = useCompanyCopy()
  const load = useCallback((signal: AbortSignal) => serviceRequestApi.track(token, signal), [token])
  const { resource, reload } = useRemoteResource(token, load)
  if (resource.status === 'loading') return <LoadingPanel />
  if (resource.status === 'error')
    return (
      <section className="management-surface request-public-card request-tracking-card">
        <AuthHeading title={copy.trackingTitle} />
        <AuthAlert>
          {resource.failure.status === 404
            ? copy.trackingUnavailable
            : requestError(resource.failure, copy, common)}
        </AuthAlert>
        <AuthButton variant="secondary" type="button" onClick={reload}>
          {common.retry}
        </AuthButton>
      </section>
    )
  const data = resource.data
  return (
    <section className="management-surface request-public-card request-tracking-card">
      <p className="request-company-name">{data.company_name}</p>
      <AuthHeading title={copy.trackingTitle} />
      <div className="request-reference">
        <span>{copy.reference}</span>
        <strong>{data.reference}</strong>
      </div>
      <div className="request-current-status">
        <span>{copy.status}</span>
        <RequestBadge status={data.status} publicView />
      </div>
      <AuthButton type="button" variant="secondary" onClick={reload}>
        <RefreshCw size={17} aria-hidden="true" />
        {copy.refresh}
      </AuthButton>
      <PublicAppointments items={data.appointments ?? []} />
      <h2>{copy.history}</h2>
      <ol className="request-timeline">
        {[...data.timeline].reverse().map((entry, index) => (
          <li key={`${entry.created_at ?? ''}:${entry.status}:${index}`}>
            <div className="request-event-heading">
              <strong>{copy.publicStatuses[entry.status]}</strong>
              <RequestDate value={entry.created_at} />
            </div>
          </li>
        ))}
      </ol>
      <CompanyContact
        name={data.company_name}
        email={data.company_email}
        phone={data.company_phone}
      />
    </section>
  )
}
