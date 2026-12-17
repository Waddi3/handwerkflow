import { ResponsiveCell } from '@/shared/components/ui/ResponsiveCell'
import { Building2, Plus, Search, UserRound, UsersRound } from 'lucide-react'
import { useCallback, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useOutletContext } from 'react-router'

import { AuthButton, AuthField } from '@/features/auth/components/AuthControls'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { readField } from '@/features/auth/utils/authForm'
import {
  Badge,
  PageHeader,
  Pagination,
  RemotePanel,
} from '@/features/companies/components/CompanyUi'
import { useRemoteResource } from '@/features/companies/hooks/useRemoteResource'
import type { Workspace } from '@/features/companies/types/companies'

import { customerApi } from '../api/customerApi'
import { useCustomerCopy } from '../hooks/useCustomerCopy'
import { customerPath, customersPath } from '../types/customers'
import type { CustomerFilters } from '../types/customers'

const defaultFilters: CustomerFilters = { search: '', type: '', status: 'active' }

export default function CustomerListPage() {
  const workspace = useOutletContext<Workspace>()
  return <CustomerDirectory workspace={workspace} key={workspace.company.id} />
}

function CustomerDirectory({ workspace }: { workspace: Workspace }) {
  const copy = useCustomerCopy()
  const { session } = useAuth()
  const companyId = workspace.company.id
  const base = customersPath(companyId)
  const [filters, setFilters] = useState<CustomerFilters>(defaultFilters)
  const [page, setPage] = useState(1)

  const load = useCallback(
    (signal: AbortSignal) => customerApi.listCustomers(companyId, filters, page, signal),
    [companyId, filters, page],
  )
  const { resource, reload } = useRemoteResource(
    JSON.stringify([session.user?.id, companyId, filters, page]),
    load,
  )

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const type = readField(form, 'type')
    const status = readField(form, 'status')
    setFilters({
      search: readField(form, 'search').trim(),
      type: type === 'individual' || type === 'business' ? type : '',
      status: status === 'archived' || status === 'all' ? status : 'active',
    })
    setPage(1)
  }

  function resetFilters() {
    setFilters(defaultFilters)
    setPage(1)
  }

  const filtered = Boolean(filters.search || filters.type || filters.status !== 'active')

  return (
    <>
      <PageHeader
        title={copy.customers}
        description={workspace.company.name}
        actions={
          <Link className="auth-button auth-button--primary" to={`${base}/new`}>
            <Plus size={18} aria-hidden="true" />
            {copy.createCustomer}
          </Link>
        }
      />
      <section className="management-surface">
        <form className="customer-filters" onSubmit={applyFilters} onReset={resetFilters}>
          <AuthField label={copy.search} name="search" type="search" maxLength={100} />
          <label className="customer-select-label">
            {copy.type}
            <select name="type" defaultValue="">
              <option value="">{copy.allTypes}</option>
              <option value="individual">{copy.types.individual}</option>
              <option value="business">{copy.types.business}</option>
            </select>
          </label>
          <label className="customer-select-label">
            {copy.status}
            <select name="status" defaultValue="active">
              <option value="active">{copy.statuses.active}</option>
              <option value="archived">{copy.statuses.archived}</option>
              <option value="all">{copy.statuses.all}</option>
            </select>
          </label>
          <div className="customer-filter-actions">
            <AuthButton type="submit">
              <Search size={17} aria-hidden="true" />
              {copy.applyFilters}
            </AuthButton>
            <AuthButton type="reset" variant="secondary">
              {copy.resetFilters}
            </AuthButton>
          </div>
        </form>

        <RemotePanel resource={resource} retry={reload}>
          {({ items, pagination }) => (
            <>
              {items.length > 0 ? (
                <div className="management-table-wrap">
                  <table role="table" className="management-table customer-table">
                    <thead role="rowgroup">
                      <tr role="row">
                        <th role="columnheader" scope="col">
                          {copy.customer}
                        </th>
                        <th role="columnheader" scope="col">
                          {copy.contact}
                        </th>
                        <th role="columnheader" scope="col">
                          {copy.status}
                        </th>
                        <th role="columnheader" scope="col">
                          {copy.actions}
                        </th>
                      </tr>
                    </thead>
                    <tbody role="rowgroup">
                      {items.map((customer) => {
                        const Icon = customer.type === 'business' ? Building2 : UserRound
                        const path = customerPath(companyId, customer.id)
                        return (
                          <tr role="row" key={customer.id}>
                            <ResponsiveCell label={copy.customer}>
                              <Link className="management-company-name" to={path}>
                                <span className="management-company-icon">
                                  <Icon size={20} aria-hidden="true" strokeWidth={1.75} />
                                </span>
                                <span>
                                  <strong>{customer.display_name}</strong>
                                  <small>{copy.types[customer.type]}</small>
                                </span>
                              </Link>
                            </ResponsiveCell>
                            <ResponsiveCell label={copy.contact}>
                              <div className="customer-contact-cell">
                                <span>{customer.email || '—'}</span>
                                {customer.phone && <small>{customer.phone}</small>}
                              </div>
                            </ResponsiveCell>
                            <ResponsiveCell label={copy.status}>
                              <Badge tone={customer.status === 'active' ? 'success' : 'neutral'}>
                                {copy.statuses[customer.status]}
                              </Badge>
                            </ResponsiveCell>
                            <ResponsiveCell label={copy.actions}>
                              <Link
                                className="management-link"
                                to={path}
                                aria-label={`${copy.view}: ${customer.display_name}`}
                              >
                                {copy.view}
                              </Link>
                            </ResponsiveCell>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="management-empty">
                  <UsersRound size={32} strokeWidth={1.5} aria-hidden="true" />
                  <p>{filtered ? copy.noMatching : copy.noCustomers}</p>
                  {!filtered && (
                    <Link className="auth-button auth-button--primary" to={`${base}/new`}>
                      {copy.createCustomer}
                    </Link>
                  )}
                </div>
              )}
              <Pagination metadata={pagination} setPage={setPage} />
            </>
          )}
        </RemotePanel>
      </section>
    </>
  )
}
