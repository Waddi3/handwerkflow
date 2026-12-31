import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { PreferencesControls } from '@/features/auth/components/PreferencesControls'
import { BrandLink } from '@/shared/components/ui/BrandLink'
import { usePreferences } from '@/shared/hooks/usePreferences'
import { apiClient } from '@/shared/lib/api/client'
import { initializeCsrf } from '@/shared/lib/api/csrf'
import { enter, forgetVisit, readVisit, roles } from './visit'
import type { DemoRole } from './visit'
import './full.css'

function demoExpiresAt(seconds: number): number {
  return Date.now() + seconds * 1000
}

export default function FullDemo({ bar = false }: { bar?: boolean }) {
  const en = usePreferences().locale === 'en'
  const titles = en
    ? { admin: 'Company admin', dispatcher: 'Dispatcher', technician: 'Technician' }
    : { admin: 'Firmenadmin', dispatcher: 'Disposition', technician: 'Techniker' }
  const [visit] = useState(readVisit)
  const [busy, setBusy] = useState(false)
  const [slow, setSlow] = useState(false)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!visit) return
    function check() {
      if (!readVisit()) {
        forgetVisit()
        window.location.replace('/')
      }
    }
    const timer = window.setInterval(check, 3000)
    window.addEventListener('pageshow', check)
    document.addEventListener('visibilitychange', check)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('pageshow', check)
      document.removeEventListener('visibilitychange', check)
    }
  }, [visit])

  async function choose(role: DemoRole) {
    if (busy) return
    const active = readVisit()
    if (active) {
      setBusy(true)
      try {
        enter({ ...active, role })
      } catch {
        setBusy(false)
        setFailed(true)
      }
      return
    }
    setBusy(true)
    setFailed(false)
    setSlow(false)
    const timer = window.setTimeout(() => setSlow(true), 6000)
    try {
      await initializeCsrf(60000)
      const { data } = await apiClient.post<{ token: string; company: string; seconds: number }>(
        '/public/demo',
        { role },
        { timeout: 60000 },
      )
      enter({
        role,
        token: data.token,
        company: data.company,
        until: demoExpiresAt(data.seconds),
      })
    } catch {
      setBusy(false)
      setFailed(true)
    } finally {
      window.clearTimeout(timer)
    }
  }

  async function leave() {
    if (busy) return
    setBusy(true)
    setFailed(false)
    try {
      await initializeCsrf()
      await apiClient.post('/public/demo/exit')
    } catch {
      /* The fixed server expiry still applies. */
    }
    forgetVisit()
    window.location.replace('/')
  }
  const exit = visit && (
    <button
      className="landing-text-link"
      type="button"
      disabled={busy}
      onClick={() => void leave()}
    >
      {busy ? (en ? 'Please wait…' : 'Bitte warten…') : en ? 'Exit demo' : 'Demo verlassen'}
    </button>
  )
  if (bar)
    return (
      <aside className="visit-bar">
        <strong>Demo · Elbquell</strong>
        <select
          aria-label={en ? 'Switch role' : 'Rolle wechseln'}
          disabled={busy}
          value={visit?.role}
          onChange={(event) => void choose(event.target.value as DemoRole)}
        >
          {roles.map((role) => (
            <option key={role} value={role}>
              {titles[role]}
            </option>
          ))}
        </select>
        {busy && <span role="status">{en ? 'Loading…' : 'Wird geladen…'}</span>}
        {failed && (
          <span role="alert">
            {en ? 'Could not switch roles.' : 'Rollenwechsel fehlgeschlagen.'}
          </span>
        )}
        {exit}
      </aside>
    )
  return (
    <div className="landing-page">
      <header className="landing-header">
        <div className="landing-header-inner">
          <BrandLink />
          <PreferencesControls />
        </div>
      </header>
      <main className="landing-main visit-main">
        <h1>{en ? 'Explore a working service company' : 'Einen Handwerksbetrieb erleben'}</h1>
        <p>
          {en
            ? 'Your private workspace lasts 20 minutes. Switch roles without losing changes. Use fictional data only. Invitations, uploads and account changes are disabled.'
            : 'Dein eigener Arbeitsbereich bleibt 20 Minuten aktiv. Beim Rollenwechsel bleiben Änderungen erhalten. Nur Beispieldaten verwenden. Einladungen, Uploads und Kontoänderungen sind deaktiviert.'}
        </p>
        <div className="visit-options">
          {roles.map((role) => (
            <button key={role} disabled={busy} type="button" onClick={() => void choose(role)}>
              <strong>{titles[role]} →</strong>
              <span>
                {role === 'admin'
                  ? en
                    ? 'Review reports and monitor operations'
                    : 'Berichte prüfen und Aufträge überblicken'
                  : role === 'dispatcher'
                    ? en
                      ? 'Plan appointments and assign jobs'
                      : 'Termine planen und Aufträge zuweisen'
                    : en
                      ? 'Work through assigned jobs and submit reports'
                      : 'Aufträge bearbeiten und Berichte einreichen'}
              </span>
            </button>
          ))}
        </div>
        {busy && (
          <p role="status">
            {slow
              ? en
                ? 'Still preparing your workspace. This may take a minute. Please keep this tab open.'
                : 'Dein Arbeitsbereich wird noch vorbereitet. Das kann eine Minute dauern. Bitte lass diesen Tab geöffnet.'
              : en
                ? 'Preparing your private workspace…'
                : 'Dein Arbeitsbereich wird vorbereitet…'}
          </p>
        )}
        {failed && (
          <p role="alert">
            {en
              ? 'Could not start. Try again in a minute.'
              : 'Start fehlgeschlagen. Bitte in einer Minute erneut versuchen.'}
          </p>
        )}
        {exit}{' '}
        {!busy && (
          <Link className="landing-text-link" to="/demo">
            {en ? 'Quick demo' : 'Kurzdemo'}
          </Link>
        )}
      </main>
    </div>
  )
}
