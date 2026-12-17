import { ResponsiveCell } from '@/shared/components/ui/ResponsiveCell'
import { ClipboardList, ExternalLink, Plus, Search } from 'lucide-react'
import { useCallback, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useOutletContext } from 'react-router'

import { AuthButton, AuthField } from '@/features/auth/components/AuthControls'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { PageHeader, Pagination, RemotePanel } from '@/features/companies/components/CompanyUi'
import { useRemoteResource } from '@/features/companies/hooks/useRemoteResource'
import type { Workspace } from '@/features/companies/types/companies'

import { serviceRequestApi } from '../api/serviceRequestApi'
import { RequestBadge, RequestDate } from '../components/RequestUi'
import { useRequestCopy } from '../hooks/useRequestCopy'
import {
  publicRequestPath,
  requestPath,
  requestsPath,
  requestStatuses,
} from '../types/serviceRequests'
import type { RequestFilters, RequestStatus } from '../types/serviceRequests'
import { field } from '../utils/requestForm'

const initialFilters: RequestFilters = { search: '', status: '', source: '' }

export default function RequestListPage() {
  const workspace = useOutletContext<Workspace>()
  return <RequestDirectory key={workspace.company.id} workspace={workspace} />
}

function RequestDirectory({ workspace }: { workspace: Workspace }) {
  const copy = useRequestCopy()
  const { session } = useAuth()
  const companyId = workspace.company.id
  const base = requestsPath(companyId)
  const [filters, setFilters] = useState(initialFilters)
  const [page, setPage] = useState(1)
  const load = useCallback(
    (signal: AbortSignal) => serviceRequestApi.list(companyId, filters, page, signal),
    [companyId, filters, page],
  )
  const { resource, reload } = useRemoteResource(
    JSON.stringify([session.user?.id, companyId, filters, page]),
    load,
  )

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const status = field(form, 'status')
    const source = field(form, 'source')
    setFilters({
      search: field(form, 'search'),
      status: requestStatuses.includes(status as RequestStatus) ? (status as RequestStatus) : '',
      source: source === 'internal' || source === 'public' ? source : '',
    })
    setPage(1)
  }

  return (
    <>
      <PageHeader
        title={copy.requests}
        description={workspace.company.name}
        actions={
          <>
            <a
              className="auth-button auth-button--secondary"
              href={publicRequestPath(workspace.company.slug)}
              target="_blank"
              rel="noreferrer"
            >
              <ExternalLink size={17} aria-hidden="true" />
              {copy.publicForm}
            </a>
            <Link className="auth-button auth-button--primary" to={`${base}/new`}>
              <Plus size={18} aria-hidden="true" />
              {copy.create}
            </Link>
          </>
        }
      />
      <section className="management-surface">
        <form
          className="customer-filters"
          onSubmit={apply}
          onReset={() => {
            setFilters(initialFilters)
            setPage(1)
          }}
        >
          <AuthField label={copy.search} name="search" type="search" maxLength={100} />
          <label className="request-select-label">
            {copy.status}
            <select name="status" defaultValue="">
              <option value="">{copy.allStatuses}</option>
              {requestStatuses.map((status) => (
                <option key={status} value={status}>
                  {copy.statuses[status]}
                </option>
              ))}
            </select>
          </label>
          <label className="request-select-label">
            {copy.source}
            <select name="source" defaultValue="">
              <option value="">{copy.allSources}</option>
              <option value="internal">{copy.sources.internal}</option>
              <option value="public">{copy.sources.public}</option>
            </select>
          </label>
          <div className="customer-filter-actions">
            <AuthButton type="submit">
              <Search size={17} aria-hidden="true" />
              {copy.applyFilters}
            </AuthButton>
            <AuthButton type="reset" variant="secondary">
              {copy.reset}
            </AuthButton>
          </div>
        </form>
        <RemotePanel resource={resource} retry={reload}>
          {({ items, pagination }) => (
            <>
              {items.length > 0 ? (
                <div className="management-table-wrap">
                  <table role="table" className="management-table request-table">
                    <thead role="rowgroup">
                      <tr role="row">
                        <th role="columnheader" scope="col">
                          {copy.request}
                        </th>
                        <th role="columnheader" scope="col">
                          {copy.customer}
                        </th>
                        <th role="columnheader" scope="col">
                          {copy.source}
                        </th>
                        <th role="columnheader" scope="col">
                          {copy.status}
                        </th>
                        <th role="columnheader" scope="col">
                          {copy.createdAt}
                        </th>
                        <th role="columnheader" scope="col">
                          {copy.view}
                        </th>
                      </tr>
                    </thead>
                    <tbody role="rowgroup">
                      {items.map((item) => {
                        const path = requestPath(companyId, item.id)
                        return (
                          <tr role="row" key={item.id}>
                            <ResponsiveCell label={copy.request}>
                              <Link className="management-company-name" to={path}>
                                <span className="management-company-icon">
                                  <ClipboardList size={20} aria-hidden="true" />
                                </span>
                                <span>
                                  <strong>{item.subject}</strong>
                                  <small>{item.reference}</small>
                                </span>
                              </Link>
                            </ResponsiveCell>
                            <ResponsiveCell label={copy.customer}>
                              {item.contact_name}
                            </ResponsiveCell>
                            <ResponsiveCell label={copy.source}>
                              {copy.sources[item.source]}
                            </ResponsiveCell>
                            <ResponsiveCell label={copy.status}>
                              <RequestBadge status={item.status} />
                            </ResponsiveCell>
                            <ResponsiveCell label={copy.createdAt}>
                              <RequestDate value={item.created_at} />
                            </ResponsiveCell>
                            <ResponsiveCell label={copy.view}>
                              <Link
                                className="management-link"
                                to={path}
                                aria-label={`${copy.view}: ${item.subject}`}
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
                  <ClipboardList size={32} aria-hidden="true" strokeWidth={1.5} />
                  <p>
                    {filters.search || filters.status || filters.source
                      ? copy.noResults
                      : copy.noRequests}
                  </p>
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
