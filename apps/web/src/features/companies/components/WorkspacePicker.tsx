import { ArrowRight, Building2 } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link } from 'react-router'

import { useAuth } from '@/features/auth/hooks/useAuth'

import { companyApi } from '../api/companyApi'
import { useCompanyCopy } from '../hooks/useCompanyCopy'
import { useRemoteResource } from '@/shared/hooks/useRemoteResource'
import { Pagination, RemotePanel, RoleBadges } from './CompanyUi'

export function WorkspacePicker() {
  const copy = useCompanyCopy()
  const { session } = useAuth()
  const [page, setPage] = useState(1)
  const load = useCallback((signal: AbortSignal) => companyApi.listWorkspaces(page, signal), [page])
  const { resource, reload } = useRemoteResource(`${session.user?.id ?? ''}:${page}`, load)

  return (
    <section className="workspace-picker" aria-label={copy.workspaceTitle}>
      <h2>{copy.workspaceTitle}</h2>
      <RemotePanel resource={resource} retry={reload}>
        {({ items, pagination }) => (
          <>
            {items.length ? (
              <div className="workspace-picker-list">
                {items.map((workspace) => (
                  <Link
                    key={workspace.membership_id}
                    className="workspace-picker-item"
                    to={`/app/workspaces/${encodeURIComponent(workspace.company.id)}`}
                  >
                    <Building2 size={21} aria-hidden="true" strokeWidth={1.75} />
                    <div>
                      <strong>{workspace.company.name}</strong>
                      <RoleBadges roles={workspace.roles} />
                    </div>
                    <ArrowRight size={18} aria-hidden="true" />
                  </Link>
                ))}
              </div>
            ) : (
              <div className="workspace-empty">
                <Building2 size={24} aria-hidden="true" strokeWidth={1.75} />
                <p>{copy.noWorkspaces}</p>
                <p>{copy.noWorkspacesHelp}</p>
              </div>
            )}
            {pagination.last_page > 1 && <Pagination metadata={pagination} setPage={setPage} />}
          </>
        )}
      </RemotePanel>
    </section>
  )
}
