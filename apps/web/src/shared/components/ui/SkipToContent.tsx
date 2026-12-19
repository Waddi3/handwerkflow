import { usePreferences } from '@/shared/hooks/usePreferences'

export function SkipToContent() {
  const { locale } = usePreferences()

  return (
    <a
      className="skip-to-content"
      href="#main-content"
      onClick={(event) => {
        // Credential and tracking links already use the URL fragment. Never replace it.
        event.preventDefault()
        document.getElementById('main-content')?.focus()
      }}
    >
      {locale === 'en' ? 'Skip to main content' : 'Zum Hauptinhalt springen'}
    </a>
  )
}
