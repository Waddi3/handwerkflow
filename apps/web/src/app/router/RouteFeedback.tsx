import { CircleAlert, LoaderCircle } from 'lucide-react'
import { Link } from 'react-router'

import { BrandLink } from '@/shared/components/ui/BrandLink'
import { usePreferences } from '@/shared/hooks/usePreferences'

export function RoutePending() {
  const { locale } = usePreferences()
  return (
    <div className="route-pending" role="status">
      <LoaderCircle size={24} className="auth-spinner" aria-hidden="true" />
      {locale === 'en' ? 'Loading page…' : 'Seite wird geladen…'}
    </div>
  )
}

export function RouteErrorPage() {
  const { locale } = usePreferences()
  const english = locale === 'en'

  return (
    <main className="route-feedback">
      <BrandLink />
      <section className="route-feedback-card" role="alert">
        <CircleAlert size={36} aria-hidden="true" />
        <h1>
          {english ? 'This page could not be loaded' : 'Diese Seite konnte nicht geladen werden'}
        </h1>
        <p>
          {english
            ? 'Reload the page and try again. Unsaved changes may be lost.'
            : 'Laden Sie die Seite neu und versuchen Sie es erneut. Nicht gespeicherte Änderungen können verloren gehen.'}
        </p>
        <div className="route-feedback-actions">
          <button
            type="button"
            className="auth-button auth-button--primary"
            onClick={() => window.location.reload()}
          >
            {english ? 'Reload page' : 'Seite neu laden'}
          </button>
          <Link className="auth-button auth-button--secondary" to="/">
            {english ? 'Back to home' : 'Zur Startseite'}
          </Link>
        </div>
      </section>
    </main>
  )
}
