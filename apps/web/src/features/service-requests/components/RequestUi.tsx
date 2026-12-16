import { Mail, Phone } from 'lucide-react'
import { useId } from 'react'
import type { ComponentPropsWithoutRef } from 'react'

import { Badge, LocalDate } from '@/features/companies/components/CompanyUi'

import { useRequestCopy } from '../hooks/useRequestCopy'
import type { ContactSnapshot, RequestStatus } from '../types/serviceRequests'

function statusTone(status: RequestStatus): 'success' | 'warning' | 'danger' | 'neutral' {
  if (status === 'accepted' || status === 'resolved' || status === 'closed') return 'success'
  if (status === 'under_review' || status === 'on_hold') return 'warning'
  if (status === 'rejected' || status === 'cancelled') return 'danger'
  return 'neutral'
}

export function RequestBadge({
  status,
  publicView = false,
}: {
  status: RequestStatus
  publicView?: boolean
}) {
  const copy = useRequestCopy()
  return (
    <Badge tone={statusTone(status)}>
      {(publicView ? copy.publicStatuses : copy.statuses)[status]}
    </Badge>
  )
}

export function RequestDate({ value }: { value: string | null }) {
  return value ? <LocalDate value={value} /> : <span>—</span>
}

type TextAreaProps = Omit<ComponentPropsWithoutRef<'textarea'>, 'id' | 'className'> & {
  label: string
  error?: string | undefined
}

export function RequestTextArea({ label, error, ...props }: TextAreaProps) {
  const id = useId()
  return (
    <div className="auth-field">
      <label htmlFor={id}>{label}</label>
      <textarea
        {...props}
        id={id}
        className="request-textarea"
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      {error && (
        <p className="auth-field-error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  )
}

export function ContactDetails({ snapshot }: { snapshot: ContactSnapshot }) {
  const copy = useRequestCopy()
  return (
    <dl>
      <dt>{copy.contactName}</dt>
      <dd>{snapshot.contact_name}</dd>
      <dt>{copy.email}</dt>
      <dd>{snapshot.email || '—'}</dd>
      <dt>{copy.phone}</dt>
      <dd>{snapshot.phone || '—'}</dd>
      <dt>{copy.location}</dt>
      <dd>
        {snapshot.street}
        {snapshot.house_number ? ` ${snapshot.house_number}` : ''}
        <br />
        {snapshot.postal_code} {snapshot.city}, {snapshot.country_code}
      </dd>
    </dl>
  )
}

export function CompanyContact({
  name,
  email,
  phone,
}: {
  name: string
  email: string
  phone: string | null
}) {
  const copy = useRequestCopy()
  return (
    <section className="request-company-contact">
      <h2>{copy.companyContact}</h2>
      <strong>{name}</strong>
      <span>
        <Mail size={17} aria-hidden="true" />
        {email}
      </span>
      {phone && (
        <span>
          <Phone size={17} aria-hidden="true" />
          {phone}
        </span>
      )}
    </section>
  )
}
