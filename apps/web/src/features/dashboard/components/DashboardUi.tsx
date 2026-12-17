import { ArrowRight, CircleCheck } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { LocalDate } from '@/features/companies/components/CompanyUi'
import { usePreferences } from '@/shared/hooks/usePreferences'

import { useDashboardCopy } from '../hooks/useDashboardCopy'

export interface Metric {
  label: string
  value: number
  icon: LucideIcon
  tone?: 'neutral' | 'accent' | 'warning' | 'success' | 'danger'
  hint?: string | undefined
}

export function MetricGrid({
  metrics,
  title,
  compact = false,
}: {
  metrics: Metric[]
  title: string
  compact?: boolean
}) {
  const { locale } = usePreferences()
  const format = new Intl.NumberFormat(locale)
  return (
    <section className="dashboard-metric-section" aria-label={title}>
      <h2>{title}</h2>
      <dl
        className={
          compact ? 'dashboard-metric-grid dashboard-metric-grid--compact' : 'dashboard-metric-grid'
        }
      >
        {metrics.map(({ label, value, icon: Icon, tone = 'neutral', hint }) => (
          <div
            className={`management-surface dashboard-metric dashboard-metric--${tone}`}
            key={label}
          >
            <dt className="dashboard-metric-top">
              <span>{label}</span>
              <span className="dashboard-metric-icon">
                <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
              </span>
            </dt>
            <dd>
              <span className="dashboard-metric-value">{format.format(value)}</span>
              {hint && <p className="dashboard-metric-hint">{hint}</p>}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

export function DashboardTimestamp({ generatedAt }: { generatedAt: string }) {
  const copy = useDashboardCopy()
  return (
    <p className="dashboard-timestamp">
      {copy.refreshed}: <LocalDate value={generatedAt} />
    </p>
  )
}

export function QueuePanel({
  title,
  hint,
  link,
  linkLabel,
  count,
  itemCount,
  children,
  empty,
}: {
  title: string
  hint?: string | undefined
  link: string
  linkLabel: string
  count: number
  itemCount: number
  children: ReactNode
  empty: string
}) {
  const copy = useDashboardCopy()
  const { locale } = usePreferences()
  return (
    <section className="management-surface dashboard-queue" aria-label={title}>
      <header className="dashboard-queue-header">
        <div>
          <h2>{title}</h2>
          {hint && <p>{hint}</p>}
        </div>
        <span className="dashboard-queue-count">{new Intl.NumberFormat(locale).format(count)}</span>
      </header>
      {itemCount > 0 ? (
        <ul className="dashboard-queue-list">{children}</ul>
      ) : (
        <div className="dashboard-empty">
          <CircleCheck size={22} strokeWidth={1.6} aria-hidden="true" />
          <p>{empty}</p>
        </div>
      )}
      <footer className="dashboard-queue-footer">
        {count > 5 && <small>{copy.queueLimit}</small>}
        <Link className="management-link" to={link}>
          {linkLabel}
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </footer>
    </section>
  )
}

export function QueueRow({
  to,
  title,
  metadata,
  badge,
}: {
  to: string
  title: string
  metadata?: ReactNode
  badge?: ReactNode
}) {
  return (
    <li>
      <Link to={to} className="dashboard-queue-row">
        <span className="dashboard-queue-label">
          <strong>{title}</strong>
          {metadata && <small>{metadata}</small>}
        </span>
        {badge && <span className="dashboard-queue-badge">{badge}</span>}
        <ArrowRight
          size={16}
          strokeWidth={1.75}
          className="dashboard-row-arrow"
          aria-hidden="true"
        />
      </Link>
    </li>
  )
}
