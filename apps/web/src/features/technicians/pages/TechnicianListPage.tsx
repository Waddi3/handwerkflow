import { ResponsiveCell } from '@/shared/components/ui/ResponsiveCell'
import { Plus, Search, Wrench } from 'lucide-react'
import { useCallback, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useOutletContext } from 'react-router'
import { AuthButton, AuthField } from '@/features/auth/components/AuthControls'
import { useAuth } from '@/features/auth/hooks/useAuth'
import {
  Badge,
  PageHeader,
  Pagination,
  RemotePanel,
} from '@/features/companies/components/CompanyUi'
import { useRemoteResource } from '@/features/companies/hooks/useRemoteResource'
import type { Workspace } from '@/features/companies/types/companies'
import { field } from '@/features/service-requests/utils/requestForm'
import { technicianApi } from '../api/technicianApi'
import { TechnicianBadges } from '../components/TechnicianUi'
import { useTechnicianCopy } from '../hooks/useTechnicianCopy'
import { canManageTechnicians, technicianPath, techniciansPath } from '../types/technicians'
import type { TechnicianFilters } from '../types/technicians'

export default function TechnicianListPage() {
  const workspace = useOutletContext<Workspace>()
  return <Directory key={workspace.company.id} workspace={workspace} />
}

function Directory({ workspace }: { workspace: Workspace }) {
  const copy = useTechnicianCopy()
  const { session } = useAuth()
  const companyId = workspace.company.id
  const admin = canManageTechnicians(workspace)
  const [filters, setFilters] = useState<TechnicianFilters>({ search: '', status: '' })
  const [page, setPage] = useState(1)
  const load = useCallback(
    (signal: AbortSignal) => technicianApi.list(companyId, filters, page, signal),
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
    setFilters({
      search: field(form, 'search'),
      status: status === 'active' || status === 'inactive' ? status : '',
    })
    setPage(1)
  }
  return (
    <>
      <PageHeader
        title={copy.technicians}
        description={workspace.company.name}
        actions={
          admin && (
            <Link
              className="auth-button auth-button--primary"
              to={techniciansPath(companyId) + '/new'}
            >
              <Plus size={18} aria-hidden="true" />
              {copy.create}
            </Link>
          )
        }
      />
      <section className="management-surface">
        <form
          className="customer-filters technician-filters"
          onSubmit={apply}
          onReset={() => {
            setFilters({ search: '', status: '' })
            setPage(1)
          }}
        >
          <AuthField label={copy.search} name="search" type="search" maxLength={100} />
          {admin && (
            <label className="request-select-label">
              {copy.status}
              <select name="status">
                <option value="">{copy.allStatuses}</option>
                <option value="active">{copy.active}</option>
                <option value="inactive">{copy.inactive}</option>
              </select>
            </label>
          )}
          <div className="customer-filter-actions">
            <AuthButton type="submit">
              <Search size={16} aria-hidden="true" />
              {copy.filter}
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
                  <table role="table" className="management-table technician-table">
                    <thead role="rowgroup">
                      <tr role="row">
                        <th role="columnheader" scope="col">
                          {copy.name}
                        </th>
                        <th role="columnheader" scope="col">
                          {copy.specialization}
                        </th>
                        <th role="columnheader" scope="col">
                          {copy.status}
                        </th>
                        <th role="columnheader" scope="col">
                          {copy.hours}
                        </th>
                        <th role="columnheader" scope="col">
                          {copy.view}
                        </th>
                      </tr>
                    </thead>
                    <tbody role="rowgroup">
                      {items.map((profile) => (
                        <tr role="row" key={profile.id}>
                          <ResponsiveCell label={copy.name}>
                            <Link
                              className="management-company-name"
                              to={technicianPath(companyId, profile.id)}
                            >
                              <span className="management-company-icon">
                                <Wrench size={20} aria-hidden="true" />
                              </span>
                              <span>
                                <strong>{profile.name}</strong>
                                {profile.email && <small>{profile.email}</small>}
                              </span>
                            </Link>
                          </ResponsiveCell>
                          <ResponsiveCell label={copy.specialization}>
                            {profile.specialization || '—'}
                            {profile.skills.length > 0 && (
                              <div className="management-roles technician-skills">
                                {profile.skills.map((skill) => (
                                  <Badge key={skill}>{skill}</Badge>
                                ))}
                              </div>
                            )}
                          </ResponsiveCell>
                          <ResponsiveCell label={copy.status}>
                            <TechnicianBadges profile={profile} />
                          </ResponsiveCell>
                          <ResponsiveCell label={copy.hours}>
                            {profile.has_working_hours ? copy.hoursSet : copy.noHours}
                          </ResponsiveCell>
                          <ResponsiveCell label={copy.view}>
                            <Link
                              className="management-link"
                              to={technicianPath(companyId, profile.id)}
                              aria-label={`${copy.view}: ${profile.name}`}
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
                  <Wrench size={32} aria-hidden="true" />
                  <p>{copy.noProfiles}</p>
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
