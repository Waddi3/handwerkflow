import { Outlet } from 'react-router'

import technicianPhoto from '@/assets/auth/service-technician.webp'
import { BrandLink } from '@/shared/components/ui/BrandLink'
import { SkipToContent } from '@/shared/components/ui/SkipToContent'

import { useAuthCopy } from '../hooks/useAuthCopy'

import { PreferencesControls } from './PreferencesControls'

export function AuthLayout({ variant = 'split' }: { variant?: 'split' | 'focused' }) {
  const copy = useAuthCopy()

  return (
    <div className={`auth-layout auth-layout--${variant}`}>
      <SkipToContent />
      <div className="auth-main">
        <header className="auth-topbar">
          <BrandLink />
          <PreferencesControls />
        </header>

        <main className="auth-content" id="main-content" tabIndex={-1}>
          <Outlet />
        </main>
      </div>

      {variant === 'split' && (
        <aside className="auth-visual" aria-label={copy.visualTitle}>
          <img src={technicianPhoto} alt="" width={1024} height={1536} />
          <div className="auth-visual-caption">
            <p className="auth-visual-title">{copy.visualTitle}</p>
            <p>{copy.visualDescription}</p>
          </div>
        </aside>
      )}
    </div>
  )
}
