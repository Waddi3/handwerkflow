import { useCallback, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useOutletContext, useParams } from 'react-router'

import { AuthAlert, AuthButton, AuthField } from '@/features/auth/components/AuthControls'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { useAuthAction } from '@/features/auth/hooks/useAuthAction'
import { PageHeader, RemotePanel } from '@/features/companies/components/CompanyUi'
import { useCompanyCopy } from '@/features/companies/hooks/useCompanyCopy'
import { useRemoteResource } from '@/features/companies/hooks/useRemoteResource'
import type { Workspace } from '@/features/companies/types/companies'

import { serviceRequestApi } from '../api/serviceRequestApi'
import { CustomerLocationPicker } from '../components/CustomerLocationPicker'
import { ContactDetails, RequestTextArea } from '../components/RequestUi'
import { useRequestCopy } from '../hooks/useRequestCopy'
import { requestPath, requestsPath } from '../types/serviceRequests'
import type { RequestDetails } from '../types/serviceRequests'
import { buildRequestInput, requestError, requestFieldError } from '../utils/requestForm'

export default function RequestFormPage() {
  const workspace = useOutletContext<Workspace>()
  const { requestId } = useParams()
  const copy = useRequestCopy()
  const companyId = workspace.company.id

  if (requestId)
    return (
      <EditRequest key={`${companyId}:${requestId}`} companyId={companyId} requestId={requestId} />
    )

  return (
    <>
      <Link className="management-link" to={requestsPath(companyId)}>
        ← {copy.requests}
      </Link>
      <PageHeader title={copy.create} description={workspace.company.name} />
      <InternalForm key={companyId} companyId={companyId} />
    </>
  )
}

function EditRequest({ companyId, requestId }: { companyId: string; requestId: string }) {
  const copy = useRequestCopy()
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
      <Link className="management-link" to={requestPath(companyId, requestId)}>
        ← {copy.request}
      </Link>
      <RemotePanel resource={resource} retry={reload}>
        {(record) => (
          <>
            <PageHeader
              title={record.customer_id ? copy.edit : copy.linkCustomer}
              description={record.reference}
            />
            {record.editable ? (
              <>
                {record.source === 'public' && (
                  <section className="management-surface management-facts">
                    <h2>{copy.contact}</h2>
                    <ContactDetails snapshot={record} />
                  </section>
                )}
                <InternalForm companyId={companyId} record={record} />
              </>
            ) : (
              <AuthAlert tone="info">{copy.readOnly}</AuthAlert>
            )}
          </>
        )}
      </RemotePanel>
    </>
  )
}

function InternalForm({ companyId, record }: { companyId: string; record?: RequestDetails }) {
  const copy = useRequestCopy()
  const common = useCompanyCopy()
  const navigate = useNavigate()
  const { pending, failure, run } = useAuthAction()
  const [customerId, setCustomerId] = useState(record?.customer_id ?? '')
  const [locationId, setLocationId] = useState(record?.customer_address_id ?? '')

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!customerId || !locationId) return
    const input = buildRequestInput(new FormData(event.currentTarget), customerId, locationId)
    void run(async () => {
      const updated = record
        ? await serviceRequestApi.update(companyId, record.id, input)
        : await serviceRequestApi.create(companyId, input)
      void navigate(requestPath(companyId, updated.id), { replace: true })
    })
  }

  return (
    <section className="management-surface management-form-surface">
      {failure && <AuthAlert>{requestError(failure, copy, common)}</AuthAlert>}
      <form className="management-form" onSubmit={submit}>
        <fieldset disabled={pending}>
          <h2>{copy.requestDetails}</h2>
          <AuthField
            label={copy.subject}
            name="subject"
            required
            maxLength={200}
            defaultValue={record?.subject ?? ''}
            error={requestFieldError(failure, 'subject', copy)}
          />
          <RequestTextArea
            label={copy.description}
            name="description"
            rows={5}
            required
            maxLength={5000}
            defaultValue={record?.description ?? ''}
            error={requestFieldError(failure, 'description', copy)}
          />
          <h2>{copy.linkedRecords}</h2>
          <CustomerLocationPicker
            companyId={companyId}
            customerId={customerId}
            locationId={locationId}
            onCustomer={(value) => {
              setCustomerId(value)
              setLocationId('')
            }}
            onLocation={setLocationId}
            customerError={requestFieldError(failure, 'customer_id', copy)}
            locationError={requestFieldError(failure, 'customer_address_id', copy)}
          />
          <div className="management-actions">
            <AuthButton type="submit" pending={pending} disabled={!customerId || !locationId}>
              {record ? copy.save : copy.create}
            </AuthButton>
            <Link
              className="auth-button auth-button--secondary"
              to={record ? requestPath(companyId, record.id) : requestsPath(companyId)}
            >
              {copy.cancel}
            </Link>
          </div>
        </fieldset>
      </form>
    </section>
  )
}
