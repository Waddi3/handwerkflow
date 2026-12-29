import { lazy, Suspense } from 'react'
import { sandbox } from '@/features/demo/visit'
import { LayoutGrid, LogOut, Menu, Settings, UserRound, X } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router'

import { AuthAlert } from '@/features/auth/components/AuthControls'
import { PreferencesControls } from '@/features/auth/components/PreferencesControls'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { useSettingsCopy } from '@/features/settings/hooks/useSettingsCopy'
import { useAuthAction } from '@/features/auth/hooks/useAuthAction'
import { BrandLink } from '@/shared/components/ui/BrandLink'
import { SkipToContent } from '@/shared/components/ui/SkipToContent'
import { MobileAppDownload } from '@/shared/components/ui/MobileAppDownload'

import { useCompanyCopy } from '../hooks/useCompanyCopy'
import { companyErrorMessage } from '../utils/companyErrors'

const VisitBar = lazy(() => import('@/features/demo/FullDemo'))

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
  const settingsCopy = useSettingsCopy()
  const { session, logout } = useAuth()
  const { pending, failure, run } = useAuthAction()
  const location = useLocation()
  const menuId = useId()
  const menuButton = useRef<HTMLButtonElement>(null)
  const [openKey, setOpenKey] = useState<string | null>(null)
  const menuOpen = openKey === location.key

  function closeMenu() {
    setOpenKey(null)
    if (menuOpen) menuButton.current?.focus()
  }

  return (
    <div className="management-shell">
      <SkipToContent />
      <aside
        className="management-sidebar"
        onKeyDown={(event) => {
          if (menuOpen && event.key === 'Escape') {
            event.preventDefault()
            closeMenu()
          }
        }}
      >
        <div className="management-brand">
          <BrandLink />
          <button
            ref={menuButton}
            className="management-menu-toggle"
            type="button"
            aria-controls={menuId}
            aria-expanded={menuOpen}
            aria-label={menuOpen ? copy.closeNavigation : copy.openNavigation}
            onClick={() => setOpenKey(menuOpen ? null : location.key)}
          >
            {menuOpen ? <X size={23} aria-hidden="true" /> : <Menu size={23} aria-hidden="true" />}
          </button>
        </div>
        <div id={menuId} className="management-sidebar-links" data-menu-open={menuOpen}>
          <div className="management-context">
            <span>{context}</span>
          </div>
          {nav.length > 0 && (
            <nav className="management-nav" aria-label={context}>
              {nav.map(({ to, label, icon: Icon, end }) => (
                <NavLink key={to} to={to} end={end ?? false} onClick={closeMenu}>
                  <Icon size={19} strokeWidth={1.75} aria-hidden="true" />
                  {label}
                </NavLink>
              ))}
            </nav>
          )}
          {!sandbox && (
            <nav className="management-nav management-account-nav" aria-label={copy.account}>
              <Link to="/app" onClick={closeMenu}>
                <LayoutGrid size={19} strokeWidth={1.75} aria-hidden="true" />
                {copy.workspaces}
              </Link>
              <Link to="/app/settings" onClick={closeMenu}>
                <Settings size={19} strokeWidth={1.75} aria-hidden="true" />
                {settingsCopy.personalTitle}
              </Link>
              <Link to="/app/profile" onClick={closeMenu}>
                <UserRound size={19} strokeWidth={1.75} aria-hidden="true" />
                {copy.signInMethods}
              </Link>
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  closeMenu()
                  void run(logout)
                }}
              >
                <LogOut size={19} strokeWidth={1.75} aria-hidden="true" />
                {copy.logout}
              </button>
            </nav>
          )}
          {!sandbox && <MobileAppDownload />}
        </div>
      </aside>
      <div className="management-main">
        {sandbox && (
          <Suspense fallback={null}>
            <VisitBar bar />
          </Suspense>
        )}
        <header className="management-topbar">
          <span className="management-current-user">{session.user?.full_name}</span>
          <div className="notification-topbar-controls">
            {headerAction}
            <PreferencesControls />
          </div>
        </header>
        <main className="management-content" id="main-content" tabIndex={-1}>
          {failure && <AuthAlert>{companyErrorMessage(failure, copy)}</AuthAlert>}
          {children}
        </main>
      </div>
    </div>
  )
}
