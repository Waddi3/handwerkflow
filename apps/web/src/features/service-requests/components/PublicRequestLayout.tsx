import { Link, Outlet } from 'react-router'

import { PreferencesControls } from '@/features/auth/components/PreferencesControls'
import { BrandLink } from '@/shared/components/ui/BrandLink'
import { SkipToContent } from '@/shared/components/ui/SkipToContent'

import { useRequestCopy } from '../hooks/useRequestCopy'

export function PublicRequestLayout() {
  const copy = useRequestCopy()
  return (
    <div className="request-public-layout">
      <SkipToContent />
      <header className="request-public-header">
        <BrandLink />
        <div className="request-public-navigation">
          <Link className="management-link" to="/track">
            {copy.track}
          </Link>
          <PreferencesControls />
        </div>
      </header>
      <main className="request-public-main" id="main-content" tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  )
}
