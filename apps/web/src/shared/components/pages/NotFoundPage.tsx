import { Link } from 'react-router'

import { BrandLink } from '@/shared/components/ui/BrandLink'
import { usePreferences } from '@/shared/hooks/usePreferences'

export default function NotFoundPage() {
  const { locale } = usePreferences()
  const english = locale === 'en'

  return (
    <main className="route-feedback">
      <BrandLink />
      <section className="route-feedback-card">
        <p className="route-feedback-code">404</p>
        <h1>{english ? 'Page not found' : 'Seite nicht gefunden'}</h1>
        <p>
          {english
            ? 'The requested page could not be found.'
            : 'Die angeforderte Seite konnte nicht gefunden werden.'}
        </p>
        <div className="route-feedback-actions">
          <Link className="auth-button auth-button--primary" to="/">
            {english ? 'Back to home' : 'Zur Startseite'}
          </Link>
        </div>
      </section>
    </main>
  )
}
