import { MapPin, Plus } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link } from 'react-router'

import { AuthAlert } from '@/features/auth/components/AuthControls'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { useAuthAction } from '@/features/auth/hooks/useAuthAction'
import { Badge, Pagination, RemotePanel } from '@/features/companies/components/CompanyUi'
import { useCompanyCopy } from '@/features/companies/hooks/useCompanyCopy'
import { useRemoteResource } from '@/features/companies/hooks/useRemoteResource'
import type { Workspace } from '@/features/companies/types/companies'

import { customerApi } from '../api/customerApi'
import { useCustomerCopy } from '../hooks/useCustomerCopy'
import { canArchiveCustomers, customerPath } from '../types/customers'
import type { Customer, CustomerAddress, CustomerStatusFilter } from '../types/customers'
import { customerErrorMessage } from '../utils/customerForm'

type AddressNotice = 'addressArchived' | 'addressRestored'

export function CustomerAddressPanel({
  workspace,
  customer,
}: {
  workspace: Workspace
  customer: Customer
}) {
  const copy = useCustomerCopy()
  const common = useCompanyCopy()
  const { session } = useAuth()
  const companyId = workspace.company.id
  const base = customerPath(companyId, customer.id)
  const active = customer.status === 'active'
  const admin = canArchiveCustomers(workspace)
  const [status, setStatus] = useState<CustomerStatusFilter>('active')
  const [page, setPage] = useState(1)
  const [notice, setNotice] = useState<AddressNotice | null>(null)
  const { pending, failure, run } = useAuthAction()

  const load = useCallback(
    (signal: AbortSignal) =>
      customerApi.listAddresses(companyId, customer.id, status, page, signal),
    [companyId, customer.id, status, page],
  )
  const { resource, reload } = useRemoteResource(
    JSON.stringify([session.user?.id, companyId, customer.id, status, page]),
    load,
  )

  function changeState(address: CustomerAddress) {
    if (!active || !admin || pending) return
    const archive = address.status === 'active'
    if (!window.confirm(archive ? copy.archiveAddressConfirm : copy.restoreAddressConfirm)) return
    setNotice(null)
    void run(async () => {
      if (archive) {
        await customerApi.archiveAddress(companyId, customer.id, address.id)
      } else {
        await customerApi.restoreAddress(companyId, customer.id, address.id)
      }
      setNotice(archive ? 'addressArchived' : 'addressRestored')
      setPage(1)
      reload()
    })
  }

  return (
    <section className="management-surface customer-address-panel">
      <header className="management-section-header">
        <h2>{copy.addresses}</h2>
        {active && (
          <Link
            className="auth-button auth-button--primary customer-compact-action"
            to={`${base}/addresses/new`}
          >
            <Plus size={17} aria-hidden="true" />
            {copy.createAddress}
          </Link>
        )}
      </header>
      <div className="customer-address-filter">
        <label className="customer-select-label">
          {copy.status}
          <select
            value={status}
            onChange={(event) => {
              const next = event.target.value
              setStatus(next === 'all' || next === 'archived' ? next : 'active')
              setPage(1)
              setNotice(null)
            }}
          >
            <option value="active">{copy.statuses.active}</option>
            <option value="archived">{copy.statuses.archived}</option>
            <option value="all">{copy.statuses.all}</option>
          </select>
        </label>
      </div>
      {notice && <AuthAlert tone="success">{copy[notice]}</AuthAlert>}
      {failure && <AuthAlert>{customerErrorMessage(failure, copy, common)}</AuthAlert>}
      <RemotePanel resource={resource} retry={reload}>
        {({ items, pagination }) => (
          <>
            {items.length > 0 ? (
              <div className="customer-address-list">
                {items.map((address) => (
                  <article className="customer-address-row" key={address.id}>
                    <span className="management-company-icon">
                      <MapPin size={20} aria-hidden="true" />
                    </span>
                    <div className="customer-address-text">
                      <strong>
                        {address.label || `${address.street} ${address.house_number ?? ''}`.trim()}
                      </strong>
                      <p>
                        {address.label && (
                          <>
                            {address.street}
                            {address.house_number ? ` ${address.house_number}` : ''}
                            <br />
                          </>
                        )}
                        {address.postal_code} {address.city}, {address.country_code}
                      </p>
                    </div>
                    <Badge tone={address.status === 'active' ? 'success' : 'neutral'}>
                      {copy.statuses[address.status]}
                    </Badge>
                    {active && (
                      <div className="management-actions customer-address-actions">
                        {address.status === 'active' && (
                          <Link
                            className="management-small-button"
                            to={`${base}/addresses/${encodeURIComponent(address.id)}/edit`}
                          >
                            {copy.editAddress}
                          </Link>
                        )}
                        {admin && (
                          <button
                            type="button"
                            className={`management-small-button${address.status === 'active' ? 'danger' : ''}`}
                            disabled={pending}
                            onClick={() => changeState(address)}
                          >
                            {address.status === 'active' ? copy.archive : copy.restore}
                          </button>
                        )}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            ) : (
              <p className="management-empty-inline">{copy.noAddresses}</p>
            )}
            <Pagination metadata={pagination} setPage={setPage} />
          </>
        )}
      </RemotePanel>
    </section>
  )
}
