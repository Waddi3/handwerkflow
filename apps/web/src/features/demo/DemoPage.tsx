import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { BriefcaseBusiness, ClipboardList, Wrench } from 'lucide-react'
import { PreferencesControls } from '@/features/auth/components/PreferencesControls'
import { BrandLink } from '@/shared/components/ui/BrandLink'
import { SkipToContent } from '@/shared/components/ui/SkipToContent'
import { usePreferences } from '@/shared/hooks/usePreferences'
import { advance, initialJobs, owner } from './workflow'
import type { Job, Role } from './workflow'
import './demo.css'

const roles = ['dispatcher', 'technician', 'admin'] as const
const icons = { dispatcher: ClipboardList, technician: Wrench, admin: BriefcaseBusiness }
const en = {
  title: 'Choose your role',
  exit: 'Exit demo',
  reset: 'Start over',
  info: 'Interactive simulation · Switch roles to finish a job. Changes stay in this tab and reset on exit, reload or after 20 minutes.',
  dispatcher: 'Dispatcher',
  technician: 'Technician',
  admin: 'Company admin',
  hints: {
    dispatcher: 'Assign an open order to Deniz.',
    technician: 'Start a visit and submit a report.',
    admin: 'Review the work and approve the report.',
  },
  stages: {
    open: 'Unassigned',
    assigned: 'Assigned',
    working: 'In progress',
    review: 'Awaiting approval',
    done: 'Completed',
  },
  actions: {
    open: 'Assign to Deniz',
    assigned: 'Start work',
    working: 'Submit report',
    review: 'Approve report',
    done: '',
  },
  titles: ['Cold radiator', 'Boiler maintenance', 'Low water pressure'],
  work: ['Valve replaced and tested', 'Boiler serviced and tested', 'Pressure adjusted and tested'],
  time: 'Labor time',
  change: 'Continue as',
  expired: 'Demo ended. Your changes were cleared.',
  empty: 'No jobs assigned yet.',
  jobs: 'Work orders',
  mine: 'My work orders',
}
const de = {
  title: 'Rolle auswählen',
  exit: 'Demo verlassen',
  reset: 'Neu starten',
  info: 'Interaktive Simulation · Wechsle die Rolle, um einen Auftrag abzuschließen. Änderungen bleiben in diesem Tab und werden beim Verlassen, Neuladen oder nach 20 Minuten gelöscht.',
  dispatcher: 'Disposition',
  technician: 'Techniker',
  admin: 'Firmenadmin',
  hints: {
    dispatcher: 'Weise Deniz einen offenen Auftrag zu.',
    technician: 'Starte einen Einsatz und reiche einen Bericht ein.',
    admin: 'Prüfe die Arbeiten und gib den Bericht frei.',
  },
  stages: {
    open: 'Nicht zugewiesen',
    assigned: 'Zugewiesen',
    working: 'In Arbeit',
    review: 'Zur Prüfung',
    done: 'Abgeschlossen',
  },
  actions: {
    open: 'Deniz zuweisen',
    assigned: 'Arbeit starten',
    working: 'Bericht einreichen',
    review: 'Bericht freigeben',
    done: '',
  },
  titles: ['Heizkörper bleibt kalt', 'Thermenwartung', 'Niedriger Wasserdruck'],
  work: [
    'Ventil ersetzt und geprüft',
    'Therme gewartet und geprüft',
    'Druck eingestellt und geprüft',
  ],
  time: 'Arbeitszeit',
  change: 'Weiter als',
  expired: 'Demo beendet. Änderungen wurden gelöscht.',
  empty: 'Noch keine Aufträge zugewiesen.',
  jobs: 'Arbeitsaufträge',
  mine: 'Meine Arbeitsaufträge',
}

export default function DemoPage() {
  const { locale } = usePreferences()
  const t = locale === 'en' ? en : de
  const [role, setRole] = useState<Role | null>(null)
  const [jobs, setJobs] = useState(initialJobs)
  const [deadline, setDeadline] = useState(0)
  const [expired, setExpired] = useState(false)

  function clearDemo(timeout: boolean) {
    setJobs(initialJobs())
    setRole(null)
    setDeadline(0)
    setExpired(timeout)
  }

  useEffect(() => {
    if (!deadline) return
    const check = () => {
      if (Date.now() >= deadline) clearDemo(true)
    }
    const timer = window.setTimeout(check, Math.max(0, deadline - Date.now()))
    document.addEventListener('visibilitychange', check)
    window.addEventListener('pageshow', check)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('pageshow', check)
    }
  }, [deadline])

  function choose(value: Role, now: number) {
    if (deadline && now >= deadline) return clearDemo(true)
    if (!deadline) setDeadline(now + 1200000)
    setExpired(false)
    setRole(value)
  }

  function progress(job: Job, minutes: number, now: number) {
    if (!role || now >= deadline) return clearDemo(true)
    setJobs((previous) =>
      previous.map((item) => (item.id === job.id ? advance(item, role, job.stage, minutes) : item)),
    )
  }

  const visible = jobs.filter((job) => role !== 'technician' || job.stage !== 'open')
  return (
    <div className="landing-page hw-demo">
      <SkipToContent />
      <header className="landing-header">
        <div className="landing-header-inner">
          <BrandLink />
          <PreferencesControls />
          <Link className="landing-text-link" to="/" replace>
            {t.exit}
          </Link>
        </div>
      </header>
      <main className="landing-main" id="main-content" tabIndex={-1}>
        <h1>{role ? 'Elbquell Wärme GmbH' : t.title}</h1>
        <p>{t.info}</p>
        {expired && <p role="status">{t.expired}</p>}
        <div className="demo-grid" role="group" aria-label={t.title}>
          {roles.map((value) => {
            const Icon = icons[value]
            return (
              <button
                key={value}
                type="button"
                aria-pressed={role === value}
                onClick={() => choose(value, Date.now())}
              >
                <Icon aria-hidden="true" size={24} />
                <strong>{t[value]}</strong>
                <span>{t.hints[value]}</span>
              </button>
            )
          })}
        </div>
        {role && (
          <>
            <div className="demo-head">
              <h2>{role === 'technician' ? t.mine : t.jobs}</h2>
              <button type="button" className="landing-text-link" onClick={() => clearDemo(false)}>
                {t.reset}
              </button>
            </div>
            {!visible.length && <p>{t.empty}</p>}
            {visible.map((job) => {
              const current = owner[job.stage]
              const index = job.id - 401
              return (
                <article key={job.id} aria-label={t.titles[index]}>
                  <div>
                    <span>
                      #{job.id} · {['Anna Bauer', 'Max Vogel', 'Mia Schmidt'][index]} · Hamburg
                    </span>
                    <h3>{t.titles[index]}</h3>
                    <strong aria-live="polite">{t.stages[job.stage]}</strong>
                    {job.stage !== 'open' && ' · Deniz Winter'}
                    {job.minutes > 0 && (
                      <p>
                        {t.work[index]} · {job.minutes} min
                      </p>
                    )}
                  </div>
                  {current === role ? (
                    <form
                      key={job.stage}
                      onSubmit={(event) => {
                        event.preventDefault()
                        progress(
                          job,
                          Number(new FormData(event.currentTarget).get('minutes')),
                          Date.now(),
                        )
                      }}
                    >
                      {job.stage === 'working' && (
                        <>
                          <p>{t.work[index]}</p>
                          <label>
                            {t.time}
                            <select name="minutes" defaultValue="60">
                              {[30, 60, 90].map((n) => (
                                <option key={n} value={n}>
                                  {n} min
                                </option>
                              ))}
                            </select>
                          </label>
                        </>
                      )}
                      <button className="auth-button auth-button--primary" type="submit">
                        {t.actions[job.stage]}
                      </button>
                    </form>
                  ) : (
                    current && (
                      <button
                        className="auth-button auth-button--secondary"
                        type="button"
                        onClick={() => choose(current, Date.now())}
                      >
                        {t.change}: {t[current]}
                      </button>
                    )
                  )}
                </article>
              )
            })}
          </>
        )}
      </main>
    </div>
  )
}
