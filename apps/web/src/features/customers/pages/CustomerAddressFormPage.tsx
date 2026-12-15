import { useCallback } from 'react'
import { Link, useOutletContext, useParams } from 'react-router'

import { AuthAlert } from '@/features/auth/components/AuthControls'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { PageHeader, RemotePanel } from '@/features/companies/components/CompanyUi'
import { useRemoteResource } from '@/features/companies/hooks/useRemoteResource'
import type { Workspace } from '@/features/companies/types/companies'

import { customerApi } from '../api/customerApi'
import { CustomerAddressForm } from '../components/CustomerAddressForm'
import { useCustomerCopy } from '../hooks/useCustomerCopy'
import { customerPath } from '../types/customers'

export default function CustomerAddressFormPage() {
  const copy = useCustomerCopy()
  const workspace = useOutletContext<Workspace>()
  const { customerId = '', addressId } = useParams()
  const companyId = workspace.company.id
  const { session } = useAuth()
  const load = useCallback(
    async (signal: AbortSignal) => {
      const [customer, address] = await Promise.all([
        customerApi.getCustomer(companyId, customerId, signal),
        addressId
          ? customerApi.getAddress(companyId, customerId, addressId, signal)
          : Promise.resolve(null),
      ])
      return { customer, address }
    },
    [companyId, customerId, addressId],
  )
  const { resource, reload } = useRemoteResource(
    JSON.stringify([session.user?.id, companyId, customerId, addressId]),
    load,
  )
  return (
    <>
      <Link className="management-link" to={customerPath(companyId, customerId)}>
        ← {copy.customer}
      </Link>
      <RemotePanel resource={resource} retry={reload}>
        {({ customer, address }) => (
          <>
            <PageHeader
              title={address ? copy.editAddress : copy.createAddress}
              description={customer.display_name}
            />
            {customer.status === 'archived' || address?.status === 'archived' ? (
              <AuthAlert tone="info">{copy.archivedReadOnly}</AuthAlert>
            ) : (
              <CustomerAddressForm
                key={`${customerId}:${addressId ?? 'new'}`}
                companyId={companyId}
                customerId={customerId}
                address={address}
              />
            )}
          </>
        )}
      </RemotePanel>
    </>
  )
}
