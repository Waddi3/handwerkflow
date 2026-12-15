import { Plus, Building2 } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link } from 'react-router'

import { useAuth } from '@/features/auth/hooks/useAuth'

import { companyApi } from '../api/companyApi'
import { Badge, PageHeader, Pagination, RemotePanel } from '../components/CompanyUi'
import { useCompanyCopy } from '../hooks/useCompanyCopy'
import { useRemoteResource } from '../hooks/useRemoteResource'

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
                  <table className="management-table">
                    <thead>
                      <tr>
                        <th scope="col">{copy.companyName}</th>
                        <th scope="col">{copy.contact}</th>
                        <th scope="col">{copy.status}</th>
                        <th scope="col">{copy.actions}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((company) => (
                        <tr key={company.id}>
                          <td>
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
                          </td>
                          <td>{company.email}</td>
                          <td>
                            <Badge tone={company.status === 'active' ? 'success' : 'warning'}>
                              {copy[company.status]}
                            </Badge>
                          </td>
                          <td>
                            <Link
                              className="management-link"
                              to={`/platform/companies/${encodeURIComponent(company.id)}`}
                            >
                              {copy.view}
                            </Link>
                          </td>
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
