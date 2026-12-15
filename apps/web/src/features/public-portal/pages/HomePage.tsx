import { useContext, useEffect, useState } from 'react'

import { PreferencesContext } from '@/app/providers/PreferencesContext'
import { env } from '@/shared/config/env'
import { getApiHealth } from '@/shared/lib/api/health'

type ConnectionStatus = 'checking' | 'connected' | 'unavailable'

export default function HomePage() {
  const preferences = useContext(PreferencesContext)
  const locale = preferences?.locale ?? 'de'
  const [status, setStatus] = useState<ConnectionStatus>('checking')

  useEffect(() => {
    const controller = new AbortController()

    getApiHealth(controller.signal)
      .then(() => {
        if (!controller.signal.aborted) {
          setStatus('connected')
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setStatus('unavailable')
        }
      })

    return () => controller.abort()
  }, [])

  const statusLabels: Record<ConnectionStatus, string> =
    locale === 'en'
      ? {
          checking: 'Checking connection …',
          connected: 'API connected',
          unavailable: 'API unavailable',
        }
      : {
          checking: 'Verbindung wird geprüft …',
          connected: 'API verbunden',
          unavailable: 'API nicht erreichbar',
        }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-slate-50 px-6 dark:bg-slate-950">
      <div className="w-full max-w-xl text-center">
        <h1 className="text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl dark:text-slate-100">
          {env.appName}
        </h1>

        <p className="mt-4 text-base text-slate-600 sm:text-lg dark:text-slate-400">
          {locale === 'en'
            ? 'Field service management for trade businesses'
            : 'Field Service Management für Handwerksbetriebe'}
        </p>

        <div
          role="status"
          className="mt-8 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
        >
          <span
            aria-hidden="true"
            className={`size-2 rounded-full ${
              status === 'connected'
                ? 'bg-emerald-500'
                : status === 'unavailable'
                  ? 'bg-red-500'
                  : 'bg-amber-500'
            }`}
          />

          {statusLabels[status]}
        </div>

        <nav
          className="mx-auto mt-8 grid max-w-sm gap-3 sm:grid-cols-2"
          aria-label={locale === 'en' ? 'Account' : 'Konto'}
        >
          <a className="auth-button auth-button--primary" href="/login">
            {locale === 'en' ? 'Sign in' : 'Anmelden'}
          </a>
          <a className="auth-button auth-button--secondary" href="/register">
            {locale === 'en' ? 'Sign up' : 'Registrieren'}
          </a>
        </nav>
      </div>
    </main>
  )
}
