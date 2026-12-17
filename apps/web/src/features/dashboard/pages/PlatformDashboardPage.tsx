import { Building2, CircleCheck, CircleX, Plus, RefreshCw, ShieldAlert } from 'lucide-react'
import { useCallback } from 'react'
import { Link } from 'react-router'

import { AuthButton } from '@/features/auth/components/AuthControls'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { Badge, PageHeader, RemotePanel } from '@/features/companies/components/CompanyUi'
import { useCompanyCopy } from '@/features/companies/hooks/useCompanyCopy'
import { useRemoteResource } from '@/features/companies/hooks/useRemoteResource'
import { getApiHealth } from '@/shared/lib/api/health'

import { dashboardApi } from '../api/dashboardApi'
import { DashboardTimestamp, MetricGrid, QueuePanel, QueueRow } from '../components/DashboardUi'
import { useDashboardCopy } from '../hooks/useDashboardCopy'

export default function PlatformDashboardPage() {
  const copy = useDashboardCopy()
  const common = useCompanyCopy()
  const { session } = useAuth()
  const load = useCallback((signal: AbortSignal) => dashboardApi.platform(signal), [])
  const { resource, reload } = useRemoteResource(session.user?.id ?? '', load)
  const { resource: health, reload: reloadHealth } = useRemoteResource(
    session.user?.id ?? '',
    getApiHealth,
  )
  return (
    <>
      <PageHeader
        title={copy.platformTitle}
        description={common.platform}
        actions={
          <>
            <AuthButton
              type="button"
              variant="secondary"
              disabled={resource.status === 'loading'}
              onClick={reload}
            >
              <RefreshCw size={17} aria-hidden="true" />
              {copy.refresh}
            </AuthButton>
            <Link className="auth-button auth-button--primary" to="/platform/companies/new">
              <Plus size={18} aria-hidden="true" />
              {copy.createCompany}
            </Link>
          </>
        }
      />
      <section className="management-surface platform-health">
        <header className="management-section-header">
          <h2>{copy.apiHealth}</h2>
          <AuthButton
            type="button"
            variant="secondary"
            disabled={health.status === 'loading'}
            onClick={reloadHealth}
          >
            <RefreshCw size={17} aria-hidden="true" />
            {copy.refreshHealth}
          </AuthButton>
        </header>
        <div role="status">
          <Badge
            tone={
              health.status === 'ready'
                ? 'success'
                : health.status === 'error'
                  ? 'warning'
                  : 'neutral'
            }
          >
            {health.status === 'ready'
              ? copy.healthConnected
              : health.status === 'loading'
                ? copy.healthChecking
                : copy.healthUnavailable}
          </Badge>
        </div>
      </section>
      <RemotePanel resource={resource} retry={reload}>
        {(data) => (
          <>
            <MetricGrid
              title={copy.companyMetrics}
              metrics={[
                {
                  label: copy.totalCompanies,
                  value: data.companies.total,
                  icon: Building2,
                  tone: 'accent',
                },
                {
                  label: copy.activeCompanies,
                  value: data.companies.active,
                  icon: CircleCheck,
                  tone: 'success',
                },
                {
                  label: copy.suspendedCompanies,
                  value: data.companies.suspended,
                  icon: CircleX,
                  tone: data.companies.suspended ? 'danger' : 'neutral',
                },
                {
                  label: copy.companiesWithoutAdmin,
                  value: data.companies.active_without_verified_admin,
                  icon: ShieldAlert,
                  tone: data.companies.active_without_verified_admin ? 'warning' : 'neutral',
                  hint: copy.companiesWithoutAdminHint,
                },
              ]}
            />
            <QueuePanel
              title={copy.recentCompanies}
              count={data.companies.total}
              itemCount={data.recent_companies.length}
              link="/platform/companies"
              linkLabel={copy.viewCompanies}
              empty={copy.noCompanies}
            >
              {data.recent_companies.map((company) => (
                <QueueRow
                  key={company.id}
                  title={company.name}
                  to={`/platform/companies/${encodeURIComponent(company.id)}`}
                  badge={
                    <Badge tone={company.status === 'active' ? 'success' : 'danger'}>
                      {company.status === 'active' ? common.active : common.suspended}
                    </Badge>
                  }
                />
              ))}
            </QueuePanel>
            <DashboardTimestamp generatedAt={data.generated_at} />
          </>
        )}
      </RemotePanel>
    </>
  )
}
