import { LayoutGrid, LogOut, UserRound } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, NavLink } from 'react-router'

import { AuthAlert } from '@/features/auth/components/AuthControls'
import { PreferencesControls } from '@/features/auth/components/PreferencesControls'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { useAuthAction } from '@/features/auth/hooks/useAuthAction'
import { BrandLink } from '@/shared/components/ui/BrandLink'

import { useCompanyCopy } from '../hooks/useCompanyCopy'
import { companyErrorMessage } from '../utils/companyErrors'

export interface ManagementNavItem {
  to: string
  label: string
  icon: LucideIcon
  end?: boolean
}

export function ManagementShell({
  context,
  nav,
  children,
  headerAction,
}: {
  context: string
  nav: ManagementNavItem[]
  children: ReactNode
  headerAction?: ReactNode
}) {
  const copy = useCompanyCopy()
  const { session, logout } = useAuth()
  const { pending, failure, run } = useAuthAction()

  return (
    <div className="management-shell">
      <aside className="management-sidebar">
        <div className="management-brand">
          <BrandLink />
        </div>
        <div className="management-context">
          <span>{context}</span>
        </div>
        {nav.length > 0 && (
          <nav className="management-nav" aria-label={context}>
            {nav.map(({ to, label, icon: Icon, end }) => (
              <NavLink key={to} to={to} end={end ?? false}>
                <Icon size={19} strokeWidth={1.75} aria-hidden="true" />
                {label}
              </NavLink>
            ))}
          </nav>
        )}
        <nav className="management-nav management-account-nav" aria-label={copy.account}>
          <Link to="/app">
            <LayoutGrid size={19} strokeWidth={1.75} aria-hidden="true" />
            {copy.workspaces}
          </Link>
          <Link to="/app/profile">
            <UserRound size={19} strokeWidth={1.75} aria-hidden="true" />
            {copy.signInMethods}
          </Link>
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              void run(logout)
            }}
          >
            <LogOut size={19} strokeWidth={1.75} aria-hidden="true" />
            {copy.logout}
          </button>
        </nav>
      </aside>
      <div className="management-main">
        <header className="management-topbar">
          <span className="management-current-user">{session.user?.full_name}</span>
          <div className="notification-topbar-controls">
            {headerAction}
            <PreferencesControls />
          </div>
        </header>
        <main className="management-content">
          {failure && <AuthAlert>{companyErrorMessage(failure, copy)}</AuthAlert>}
          {children}
        </main>
      </div>
    </div>
  )
}
