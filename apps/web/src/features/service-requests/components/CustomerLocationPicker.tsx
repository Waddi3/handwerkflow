import { ExternalLink, Search } from 'lucide-react'
import { useCallback, useState } from 'react'

import { AuthButton, AuthField } from '@/features/auth/components/AuthControls'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { Pagination, RemotePanel } from '@/features/companies/components/CompanyUi'
import { useRemoteResource } from '@/features/companies/hooks/useRemoteResource'
import { customerApi } from '@/features/customers/api/customerApi'
import { customerPath, customersPath } from '@/features/customers/types/customers'
import type { CustomerAddress } from '@/features/customers/types/customers'

import { useRequestCopy } from '../hooks/useRequestCopy'

function formatLocation(address: CustomerAddress): string {
  return [
    address.label,
    [address.street, address.house_number].filter(Boolean).join(' '),
    `${address.postal_code} ${address.city}`,
  ]
    .filter(Boolean)
    .join(' · ')
}

export function CustomerLocationPicker({
  companyId,
  customerId,
  locationId,
  onCustomer,
  onLocation,
  customerError,
  locationError,
}: {
  companyId: string
  customerId: string
  locationId: string
  onCustomer: (value: string) => void
  onLocation: (value: string) => void
  customerError?: string | undefined
  locationError?: string | undefined
}) {
  const copy = useRequestCopy()
  const { session } = useAuth()
  const [search, setSearch] = useState('')
  const [appliedSearch, setAppliedSearch] = useState('')
  const [page, setPage] = useState(1)
  const load = useCallback(
    (signal: AbortSignal) =>
      customerApi.listCustomers(
        companyId,
        { search: appliedSearch, status: 'active', type: '' },
        page,
        signal,
      ),
    [companyId, appliedSearch, page],
  )
  const { resource, reload } = useRemoteResource(
    JSON.stringify([session.user?.id, companyId, appliedSearch, page]),
    load,
  )

  function apply() {
    setAppliedSearch(search.trim())
    setPage(1)
    reload()
  }

  return (
    <div className="request-picker">
      <div className="request-picker-search">
        <AuthField
          label={copy.customerSearch}
          type="search"
          value={search}
          maxLength={100}
          onChange={(event) => setSearch(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              apply()
            }
          }}
        />
        <AuthButton type="button" variant="secondary" onClick={apply}>
          <Search size={17} aria-hidden="true" />
          {copy.applyFilters}
        </AuthButton>
      </div>
      <RemotePanel resource={resource} retry={reload}>
        {({ items, pagination }) => (
          <>
            <label className="request-select-label">
              {copy.customer}
              <select
                value={customerId}
                required
                onChange={(event) => onCustomer(event.target.value)}
                aria-invalid={Boolean(customerError)}
              >
                <option value="">{copy.chooseCustomer}</option>
                {customerId && !items.some((item) => item.id === customerId) && (
                  <option value={customerId}>{copy.selectedCustomer}</option>
                )}
                {items.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.display_name}
                    {item.email ? ` · ${item.email}` : ''}
                  </option>
                ))}
              </select>
            </label>
            {customerError && <p className="auth-field-error">{customerError}</p>}
            {items.length === 0 && <p className="request-muted">{copy.noCustomers}</p>}
            {pagination.last_page > 1 && <Pagination metadata={pagination} setPage={setPage} />}
          </>
        )}
      </RemotePanel>
      <a
        className="management-link request-external"
        href={`${customersPath(companyId)}/new`}
        target="_blank"
        rel="noreferrer"
      >
        <ExternalLink size={15} aria-hidden="true" />
        {copy.createCustomer}
      </a>
      {customerId && (
        <LocationPicker
          key={customerId}
          companyId={companyId}
          customerId={customerId}
          locationId={locationId}
          onLocation={onLocation}
          error={locationError}
        />
      )}
    </div>
  )
}

function LocationPicker({
  companyId,
  customerId,
  locationId,
  onLocation,
  error,
}: {
  companyId: string
  customerId: string
  locationId: string
  onLocation: (value: string) => void
  error?: string | undefined
}) {
  const copy = useRequestCopy()
  const { session } = useAuth()
  const [page, setPage] = useState(1)
  const load = useCallback(
    (signal: AbortSignal) =>
      customerApi.listAddresses(companyId, customerId, 'active', page, signal),
    [companyId, customerId, page],
  )
  const { resource, reload } = useRemoteResource(
    JSON.stringify([session.user?.id, companyId, customerId, page]),
    load,
  )

  return (
    <>
      <RemotePanel resource={resource} retry={reload}>
        {({ items, pagination }) => (
          <>
            <label className="request-select-label">
              {copy.location}
              <select
                required
                value={locationId}
                aria-invalid={Boolean(error)}
                onChange={(event) => onLocation(event.target.value)}
              >
                <option value="">{copy.chooseLocation}</option>
                {locationId && !items.some((item) => item.id === locationId) && (
                  <option value={locationId}>{copy.selectedLocation}</option>
                )}
                {items.map((address) => (
                  <option key={address.id} value={address.id}>
                    {formatLocation(address)}
                  </option>
                ))}
              </select>
            </label>
            {error && <p className="auth-field-error">{error}</p>}
            {items.length === 0 && <p className="request-muted">{copy.noLocations}</p>}
            {pagination.last_page > 1 && <Pagination metadata={pagination} setPage={setPage} />}
          </>
        )}
      </RemotePanel>
      <a
        className="management-link request-external"
        href={customerPath(companyId, customerId)}
        target="_blank"
        rel="noreferrer"
      >
        <ExternalLink size={15} aria-hidden="true" />
        {copy.manageLocations}
      </a>
      <AuthButton type="button" variant="secondary" onClick={reload}>
        {copy.refreshLocations}
      </AuthButton>
    </>
  )
}
