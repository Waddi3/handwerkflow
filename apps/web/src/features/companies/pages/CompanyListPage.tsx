import { ResponsiveCell } from '@/shared/components/ui/ResponsiveCell'
import { Plus, Building2 } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link } from 'react-router'

import { useAuth } from '@/features/auth/hooks/useAuth'

import { companyApi } from '../api/companyApi'
import { Badge, PageHeader, Pagination, RemotePanel } from '../components/CompanyUi'
import { useCompanyCopy } from '../hooks/useCompanyCopy'
import { useRemoteResource } from '@/shared/hooks/useRemoteResource'

export default function CompanyListPage() {
  const copy = useCompanyCopy()
  const { session } = useAuth()
  const [page, setPage] = useState(1)
  const load = useCallback((signal: AbortSignal) => companyApi.listCompanies(page, signal), [page])
  const { resource, reload } = useRemoteResource(`${session.user?.id ?? ''}:${page}`, load)

  return (
    <>
      <PageHeader
        title={copy.companies}
        description={copy.companiesDescription}
        actions={
          <Link className="auth-button auth-button--primary" to="/platform/companies/new">
            <Plus size={18} aria-hidden="true" />
            {copy.createCompany}
          </Link>
        }
      />
      <section className="management-surface">
        <RemotePanel resource={resource} retry={reload}>
          {({ items, pagination }) => (
            <>
              {items.length ? (
                <div className="management-table-wrap">
                  <table role="table" className="management-table">
                    <thead role="rowgroup">
                      <tr role="row">
                        <th role="columnheader" scope="col">
                          {copy.companyName}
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
                      {items.map((company) => (
                        <tr role="row" key={company.id}>
                          <ResponsiveCell label={copy.companyName}>
                            <Link
                              className="management-company-name"
                              to={`/platform/companies/${encodeURIComponent(company.id)}`}
                            >
                              <span className="management-company-icon">
                                <Building2 size={21} strokeWidth={1.75} aria-hidden="true" />
                              </span>
                              <span>
                                <strong>{company.name}</strong>
                                <small>
                                  {company.city}, {company.country_code}
                                </small>
                              </span>
                            </Link>
                          </ResponsiveCell>
                          <ResponsiveCell label={copy.contact}>{company.email}</ResponsiveCell>
                          <ResponsiveCell label={copy.status}>
                            <Badge tone={company.status === 'active' ? 'success' : 'warning'}>
                              {copy[company.status]}
                            </Badge>
                          </ResponsiveCell>
                          <ResponsiveCell label={copy.actions}>
                            <Link
                              className="management-link"
                              to={`/platform/companies/${encodeURIComponent(company.id)}`}
                            >
                              {copy.view}
                            </Link>
                          </ResponsiveCell>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="management-empty">
                  <Building2 size={32} strokeWidth={1.5} aria-hidden="true" />
                  <p>{copy.noCompanies}</p>
                  <Link className="auth-button auth-button--primary" to="/platform/companies/new">
                    {copy.createCompany}
                  </Link>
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
