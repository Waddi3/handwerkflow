import { Pencil } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router'

import { AuthAlert, AuthButton } from '@/features/auth/components/AuthControls'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { useAuthAction } from '@/features/auth/hooks/useAuthAction'
import { Badge, PageHeader, RemotePanel } from '@/features/companies/components/CompanyUi'
import { useCompanyCopy } from '@/features/companies/hooks/useCompanyCopy'
import { useRemoteResource } from '@/features/companies/hooks/useRemoteResource'
import type { Workspace } from '@/features/companies/types/companies'

import { customerApi } from '../api/customerApi'
import { CustomerAddressPanel } from '../components/CustomerAddressPanel'
import { useCustomerCopy } from '../hooks/useCustomerCopy'
import { canArchiveCustomers, customerPath, customersPath } from '../types/customers'
import type { Customer } from '../types/customers'
import { customerErrorMessage } from '../utils/customerForm'

type CustomerNotice = 'customerArchived' | 'customerRestored'

export default function CustomerDetailPage() {
  const workspace = useOutletContext<Workspace>()
  const { customerId = '' } = useParams()
  return (
    <CustomerDetailsLoader
      key={`${workspace.company.id}:${customerId}`}
      workspace={workspace}
      customerId={customerId}
    />
  )
}

function CustomerDetailsLoader({
  workspace,
  customerId,
}: {
  workspace: Workspace
  customerId: string
}) {
  const copy = useCustomerCopy()
  const { session } = useAuth()
  const [notice, setNotice] = useState<CustomerNotice | null>(null)
  const companyId = workspace.company.id
  const load = useCallback(
    (signal: AbortSignal) => customerApi.getCustomer(companyId, customerId, signal),
    [companyId, customerId],
  )
  const { resource, reload } = useRemoteResource(
    JSON.stringify([session.user?.id, companyId, customerId]),
    load,
  )
  return (
    <>
      <Link className="management-link" to={customersPath(companyId)}>
        ← {copy.customers}
      </Link>
      {notice && <AuthAlert tone="success">{copy[notice]}</AuthAlert>}
      <RemotePanel resource={resource} retry={reload}>
        {(customer) => (
          <CustomerDetails
            workspace={workspace}
            customer={customer}
            clearNotice={() => setNotice(null)}
            updated={(value) => {
              setNotice(value)
              reload()
            }}
          />
        )}
      </RemotePanel>
    </>
  )
}

function CustomerDetails({
  workspace,
  customer,
  clearNotice,
  updated,
}: {
  workspace: Workspace
  customer: Customer
  clearNotice: () => void
  updated: (notice: CustomerNotice) => void
}) {
  const copy = useCustomerCopy()
  const common = useCompanyCopy()
  const { pending, failure, run } = useAuthAction()
  const companyId = workspace.company.id
  const path = customerPath(companyId, customer.id)
  const active = customer.status === 'active'
  const admin = canArchiveCustomers(workspace)
  const contactPerson = [customer.first_name, customer.last_name].filter(Boolean).join(' ')

  function changeState() {
    if (
      !admin ||
      pending ||
      !window.confirm(active ? copy.archiveCustomerConfirm : copy.restoreCustomerConfirm)
    )
      return
    clearNotice()
    void run(async () => {
      if (active) {
        await customerApi.archiveCustomer(companyId, customer.id)
      } else {
        await customerApi.restoreCustomer(companyId, customer.id)
      }
      updated(active ? 'customerArchived' : 'customerRestored')
    })
  }

  return (
    <>
      <PageHeader
        title={customer.display_name}
        description={copy.types[customer.type]}
        actions={
          active ? (
            <Link className="auth-button auth-button--secondary" to={`${path}/edit`}>
              <Pencil size={17} aria-hidden="true" />
              {copy.editCustomer}
            </Link>
          ) : undefined
        }
      />
      <div className="management-detail-grid">
        <section className="management-surface management-facts">
          <header className="management-section-header">
            <h2>{copy.profile}</h2>
          </header>
          <dl>
            <dt>{copy.type}</dt>
            <dd>{copy.types[customer.type]}</dd>
            {customer.type === 'business' && (
              <>
                <dt>{copy.contactPerson}</dt>
                <dd>{contactPerson || '—'}</dd>
              </>
            )}
            <dt>{copy.email}</dt>
            <dd>{customer.email || '—'}</dd>
            <dt>{copy.phone}</dt>
            <dd>{customer.phone || '—'}</dd>
          </dl>
        </section>
        <section className="management-surface management-status-panel">
          <header className="management-section-header">
            <h2>{copy.status}</h2>
            <Badge tone={active ? 'success' : 'neutral'}>{copy.statuses[customer.status]}</Badge>
          </header>
          {failure && <AuthAlert>{customerErrorMessage(failure, copy, common)}</AuthAlert>}
          {!active && <p>{copy.archivedReadOnly}</p>}
          {admin &&
            (active ? (
              <>
                <p>{copy.archiveCustomerDescription}</p>
                <button
                  type="button"
                  className="management-danger-button"
                  disabled={pending}
                  onClick={changeState}
                >
                  {copy.archiveCustomer}
                </button>
              </>
            ) : (
              <AuthButton type="button" pending={pending} onClick={changeState}>
                {copy.restoreCustomer}
              </AuthButton>
            ))}
        </section>
      </div>
      <CustomerAddressPanel key={customer.id} workspace={workspace} customer={customer} />
    </>
  )
}
