import { ResponsiveCell } from '@/shared/components/ui/ResponsiveCell'
import { MailPlus, Search, UserRound, UsersRound } from 'lucide-react'
import { useCallback, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useOutletContext } from 'react-router'

import { AuthButton, AuthField } from '@/features/auth/components/AuthControls'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { readField } from '@/features/auth/utils/authForm'

import { teamApi } from '../api/teamApi'
import { Badge, PageHeader, Pagination, RemotePanel, RoleBadges } from '../components/CompanyUi'
import { useCompanyCopy } from '../hooks/useCompanyCopy'
import { useRemoteResource } from '@/shared/hooks/useRemoteResource'
import type { Workspace } from '../types/companies'
import { companyRoles, isCompanyRole } from '../types/team'
import type { MemberFilters } from '../types/team'

const emptyFilters: MemberFilters = { search: '', status: '', role: '' }

export default function WorkspaceTeamPage() {
  const workspace = useOutletContext<Workspace>()
  if (!workspace.roles.includes('company_admin')) {
    return <Navigate to={`/app/workspaces/${encodeURIComponent(workspace.company.id)}`} replace />
  }
  return <TeamDirectory key={workspace.company.id} workspace={workspace} />
}

function TeamDirectory({ workspace }: { workspace: Workspace }) {
  const copy = useCompanyCopy()
  const { session } = useAuth()
  const companyId = workspace.company.id
  const base = `/app/workspaces/${encodeURIComponent(companyId)}`
  const [filters, setFilters] = useState<MemberFilters>(emptyFilters)
  const [page, setPage] = useState(1)

  const load = useCallback(
    (signal: AbortSignal) => teamApi.listMembers(companyId, filters, page, signal),
    [companyId, filters, page],
  )
  const { resource, reload } = useRemoteResource(
    JSON.stringify([session.user?.id, companyId, filters, page]),
    load,
  )

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const role = readField(data, 'role')
    const status = readField(data, 'status')
    setFilters({
      search: readField(data, 'search').trim(),
      role: isCompanyRole(role) ? role : '',
      status: status === 'active' || status === 'inactive' ? status : '',
    })
    setPage(1)
  }

  function clearFilters() {
    setFilters(emptyFilters)
    setPage(1)
  }

  const filtered = Boolean(filters.search || filters.status || filters.role)

  return (
    <>
      <PageHeader
        title={copy.team}
        description={workspace.company.name}
        actions={
          <Link className="auth-button auth-button--primary" to={`${base}/invitations`}>
            <MailPlus size={18} aria-hidden="true" />
            {copy.inviteMember}
          </Link>
        }
      />
      <section className="management-surface team-directory">
        <form className="team-filters" onSubmit={applyFilters} onReset={clearFilters}>
          <AuthField label={copy.searchMembers} name="search" type="search" maxLength={100} />
          <label className="team-select-label">
            {copy.status}
            <select name="status" defaultValue="">
              <option value="">{copy.allStatuses}</option>
              <option value="active">{copy.active}</option>
              <option value="inactive">{copy.inactive}</option>
            </select>
          </label>
          <label className="team-select-label">
            {copy.roles}
            <select name="role" defaultValue="">
              <option value="">{copy.allRoles}</option>
              {companyRoles.map((role) => (
                <option value={role} key={role}>
                  {copy.roleNames[role]}
                </option>
              ))}
            </select>
          </label>
          <div className="team-filter-actions">
            <AuthButton type="submit">
              <Search size={17} aria-hidden="true" />
              {copy.applyFilters}
            </AuthButton>
            <AuthButton type="reset" variant="secondary">
              {copy.clearFilters}
            </AuthButton>
          </div>
        </form>
        <RemotePanel resource={resource} retry={reload}>
          {({ items, pagination }) => (
            <>
              {items.length > 0 ? (
                <div className="management-table-wrap">
                  <table role="table" className="management-table team-table">
                    <thead role="rowgroup">
                      <tr role="row">
                        <th role="columnheader" scope="col">
                          {copy.member}
                        </th>
                        <th role="columnheader" scope="col">
                          {copy.roles}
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
                      {items.map((member) => {
                        const path = `${base}/members/${encodeURIComponent(member.id)}`
                        return (
                          <tr role="row" key={member.id}>
                            <ResponsiveCell label={copy.member}>
                              <Link className="management-company-name" to={path}>
                                <span className="management-company-icon">
                                  <UserRound size={20} aria-hidden="true" strokeWidth={1.75} />
                                </span>
                                <span>
                                  <strong>{member.user.name || member.user.email}</strong>
                                  <small>{member.user.email}</small>
                                  {member.id === workspace.membership_id && (
                                    <small>{copy.currentMember}</small>
                                  )}
                                </span>
                              </Link>
                            </ResponsiveCell>
                            <ResponsiveCell label={copy.roles}>
                              <RoleBadges roles={member.roles} />
                            </ResponsiveCell>
                            <ResponsiveCell label={copy.status}>
                              <Badge tone={member.status === 'active' ? 'success' : 'neutral'}>
                                {copy[member.status]}
                              </Badge>
                            </ResponsiveCell>
                            <ResponsiveCell label={copy.actions}>
                              <Link
                                className="management-link"
                                to={path}
                                aria-label={`${copy.manageMember}: ${member.user.name || member.user.email}`}
                              >
                                {copy.manageMember}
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
                  <p>{filtered ? copy.noMatchingMembers : copy.noMembers}</p>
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
