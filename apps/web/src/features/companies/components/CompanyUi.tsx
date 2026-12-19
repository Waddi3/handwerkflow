import { ArrowLeft, ArrowRight, LoaderCircle } from 'lucide-react'
import type { ReactNode } from 'react'

import { AuthAlert, AuthButton } from '@/features/auth/components/AuthControls'
import { usePreferences } from '@/shared/hooks/usePreferences'

import { useCompanyCopy } from '../hooks/useCompanyCopy'
import type { RemoteResource } from '@/shared/hooks/useRemoteResource'
import type { CompanyRole, Pagination as PageMetadata } from '../types/companies'
import { companyErrorMessage } from '../utils/companyErrors'

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string
  description?: string
  actions?: ReactNode
}) {
  return (
    <header className="management-page-header">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="management-actions">{actions}</div>}
    </header>
  )
}

export function LoadingPanel() {
  const copy = useCompanyCopy()
  return (
    <p className="management-loading" role="status">
      <LoaderCircle className="auth-spinner" size={20} aria-hidden="true" />
      {copy.loading}
    </p>
  )
}

export function RemotePanel<T>({
  resource,
  retry,
  children,
}: {
  resource: RemoteResource<T>
  retry: () => void
  children: (data: T) => ReactNode
}) {
  const copy = useCompanyCopy()
  if (resource.status === 'loading') return <LoadingPanel />
  if (resource.status === 'error')
    return (
      <div className="management-state">
        <AuthAlert>{companyErrorMessage(resource.failure, copy)}</AuthAlert>
        <AuthButton type="button" variant="secondary" onClick={retry}>
          {copy.retry}
        </AuthButton>
      </div>
    )
  return <>{children(resource.data)}</>
}

export function Badge({
  children,
  tone = 'neutral',
}: {
  children: ReactNode
  tone?: 'success' | 'warning' | 'danger' | 'neutral'
}) {
  return <span className={`management-badge management-badge--${tone}`}>{children}</span>
}

export function RoleBadges({ roles }: { roles: CompanyRole[] }) {
  const copy = useCompanyCopy()
  return (
    <div className="management-roles">
      {roles.map((role) => (
        <Badge key={role}>{copy.roleNames[role]}</Badge>
      ))}
    </div>
  )
}

export function Pagination({
  metadata,
  setPage,
}: {
  metadata: PageMetadata
  setPage: (page: number) => void
}) {
  const copy = useCompanyCopy()
  const { locale } = usePreferences()
  return (
    <div className="management-pagination">
      <p>
        {new Intl.NumberFormat(locale).format(metadata.total)} {copy.total}
      </p>
      <div>
        <button
          type="button"
          aria-label={copy.previous}
          disabled={metadata.current_page <= 1}
          onClick={() => setPage(metadata.current_page - 1)}
        >
          <ArrowLeft size={17} aria-hidden="true" />
        </button>
        <span>
          {copy.page} {metadata.current_page} {copy.of} {metadata.last_page}
        </span>
        <button
          type="button"
          aria-label={copy.next}
          disabled={metadata.current_page >= metadata.last_page}
          onClick={() => setPage(metadata.current_page + 1)}
        >
          <ArrowRight size={17} aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}

export function LocalDate({ value }: { value: string }) {
  const { locale } = usePreferences()
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return <span>—</span>
  return (
    <time dateTime={value}>
      {new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(date)}
    </time>
  )
}
