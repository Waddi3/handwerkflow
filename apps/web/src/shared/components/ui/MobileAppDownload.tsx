import { Smartphone } from 'lucide-react'
import { useId } from 'react'

import { mobileApp } from '@/shared/config/mobileApp'
import { usePreferences } from '@/shared/hooks/usePreferences'

export function MobileAppDownload() {
  const { locale } = usePreferences()
  const statusId = useId()
  const label = locale === 'en' ? 'Download App' : 'App herunterladen'
  const soon = locale === 'en' ? 'Coming soon' : 'Bald verfügbar'
  const content = (
    <>
      <Smartphone size={19} aria-hidden="true" />
      {label}
    </>
  )

  return (
    <div className="mobile-app-download">
      {mobileApp.downloadUrl ? (
        <a className="auth-button auth-button--secondary" href={mobileApp.downloadUrl}>
          {content}
        </a>
      ) : (
        <>
          <button
            type="button"
            className="auth-button auth-button--secondary"
            disabled
            aria-describedby={statusId}
          >
            {content}
          </button>
          <span id={statusId}>{soon}</span>
        </>
      )}
    </div>
  )
}
