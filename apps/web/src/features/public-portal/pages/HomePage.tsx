import { demoUrl } from '@/features/demo/visit'
import { ArrowRight, CalendarDays, ClipboardCheck, ClipboardList, FileText } from 'lucide-react'
import { Link } from 'react-router'

import technicianPhoto from '@/assets/auth/service-technician.webp'
import { PreferencesControls } from '@/features/auth/components/PreferencesControls'
import { dePublicPortal } from '@/i18n/locales/de/publicPortal'
import { enPublicPortal } from '@/i18n/locales/en/publicPortal'
import { BrandLink } from '@/shared/components/ui/BrandLink'
import { SkipToContent } from '@/shared/components/ui/SkipToContent'
import { MobileAppDownload } from '@/shared/components/ui/MobileAppDownload'
import { usePreferences } from '@/shared/hooks/usePreferences'

const stepIcons = [ClipboardList, CalendarDays, ClipboardCheck]

export default function HomePage() {
  const { locale } = usePreferences()
  const copy = locale === 'en' ? enPublicPortal : dePublicPortal

  return (
    <div className="landing-page">
      <SkipToContent />
      <header className="landing-header">
        <div className="landing-header-inner">
          <BrandLink />
          <nav className="landing-nav" aria-label={copy.menu}>
            <Link className="landing-text-link" to="/track">
              {copy.track}
            </Link>
            <PreferencesControls />
            <Link className="auth-button auth-button--secondary" to="/login">
              {copy.signIn}
            </Link>
          </nav>
        </div>
      </header>
      <main className="landing-main" id="main-content" tabIndex={-1}>
        <section className="landing-hero">
          <div className="landing-hero-copy">
            <h1>{copy.heading}</h1>
            <p>{copy.intro}</p>
            <div className="landing-actions">
              {demoUrl && /^https:\/\/|^http:\/\/127\.0\.0\.1:/.test(demoUrl) && (
                <a
                  className="auth-button auth-button--secondary"
                  href={demoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {locale === 'en' ? 'Full demo' : 'Vollständige Demo'}
                </a>
              )}
              <Link className="auth-button auth-button--secondary" to="/demo">
                {locale === 'en' ? 'Try demo' : 'Demo ausprobieren'}
              </Link>
              <Link className="auth-button auth-button--primary" to="/register">
                {copy.register}
                <ArrowRight size={19} aria-hidden="true" />
              </Link>
              <Link className="auth-button auth-button--secondary" to="/login">
                {copy.signIn}
              </Link>
            </div>
          </div>
          <div className="landing-hero-visual">
            <img
              src={technicianPhoto}
              alt={copy.imageAlt}
              width={1024}
              height={1536}
              fetchPriority="high"
            />
            <div className="landing-preview">
              <h2>{copy.preview}</h2>
              <ol>
                <li>
                  <ClipboardList size={20} aria-hidden="true" />
                  {copy.previewRequest}
                </li>
                <li>
                  <CalendarDays size={20} aria-hidden="true" />
                  {copy.previewOrder}
                </li>
                <li>
                  <FileText size={20} aria-hidden="true" />
                  {copy.previewReport}
                </li>
              </ol>
            </div>
          </div>
        </section>

        <section className="landing-workflow">
          <h2>{copy.workflow}</h2>
          <div className="landing-step-grid">
            {copy.steps.map((step, index) => {
              const Icon = stepIcons[index] ?? ClipboardList
              return (
                <article className="landing-step" key={step.title}>
                  <div className="landing-step-icon">
                    <Icon size={25} aria-hidden="true" />
                  </div>
                  <h3>{step.title}</h3>
                  <p>{step.description}</p>
                </article>
              )
            })}
          </div>
        </section>

        <div className="landing-secondary-grid">
          <section className="landing-secondary-card">
            <h2>{copy.trackingTitle}</h2>
            <p>{copy.trackingDescription}</p>
            <div className="landing-actions">
              <Link className="auth-button auth-button--secondary" to="/track">
                {copy.track}
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
            </div>
          </section>
          <section className="landing-secondary-card landing-mobile-card">
            <h2>{copy.mobileTitle}</h2>
            <p>{copy.mobileDescription}</p>
            <MobileAppDownload />
          </section>
        </div>
      </main>
      <footer className="landing-footer">
        <BrandLink />
      </footer>
    </div>
  )
}
