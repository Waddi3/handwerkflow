import { useCallback } from 'react'
import { Link, useOutletContext, useParams } from 'react-router'

import { AuthAlert } from '@/features/auth/components/AuthControls'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { PageHeader, RemotePanel } from '@/features/companies/components/CompanyUi'
import { useRemoteResource } from '@/features/companies/hooks/useRemoteResource'
import type { Workspace } from '@/features/companies/types/companies'

import { customerApi } from '../api/customerApi'
import { CustomerForm } from '../components/CustomerForm'
import { useCustomerCopy } from '../hooks/useCustomerCopy'
import { customerPath, customersPath } from '../types/customers'

export default function CustomerFormPage() {
  const copy = useCustomerCopy()
  const workspace = useOutletContext<Workspace>()
  const { customerId } = useParams()
  const companyId = workspace.company.id

  if (customerId)
    return (
      <EditCustomer
        key={`${companyId}:${customerId}`}
        companyId={companyId}
        customerId={customerId}
      />
    )

  return (
    <>
      <Link className="management-link" to={customersPath(companyId)}>
        ← {copy.customers}
      </Link>
      <PageHeader title={copy.createCustomer} description={workspace.company.name} />
      <CustomerForm key={companyId} companyId={companyId} />
    </>
  )
}

function EditCustomer({ companyId, customerId }: { companyId: string; customerId: string }) {
  const copy = useCustomerCopy()
  const { session } = useAuth()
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
      <Link className="management-link" to={customerPath(companyId, customerId)}>
        ← {copy.customer}
      </Link>
      <RemotePanel resource={resource} retry={reload}>
        {(customer) => (
          <>
            <PageHeader title={copy.editCustomer} description={customer.display_name} />
            {customer.status === 'archived' ? (
              <AuthAlert tone="info">{copy.archivedReadOnly}</AuthAlert>
            ) : (
              <CustomerForm companyId={companyId} customer={customer} />
            )}
          </>
        )}
      </RemotePanel>
    </>
  )
}
