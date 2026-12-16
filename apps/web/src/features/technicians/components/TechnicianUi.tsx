import { AuthAlert } from '@/features/auth/components/AuthControls'
import { Badge } from '@/features/companies/components/CompanyUi'
import { useCompanyCopy } from '@/features/companies/hooks/useCompanyCopy'
import { companyErrorMessage } from '@/features/companies/utils/companyErrors'
import type { ApiFailure } from '@/shared/lib/api/errors'
import { useTechnicianCopy } from '../hooks/useTechnicianCopy'
import type { TechnicianProfile } from '../types/technicians'

export function TechnicianBadges({ profile }: { profile: TechnicianProfile }) {
  const copy = useTechnicianCopy()
  return (
    <div className="management-roles">
      <Badge tone={profile.status === 'active' ? 'success' : 'neutral'}>
        {copy[profile.status]}
      </Badge>
      <Badge tone={profile.assignable ? 'success' : 'warning'}>
        {profile.assignable ? copy.assignable : copy.notAssignable}
      </Badge>
    </div>
  )
}
export function TechnicianError({
  failure,
  conflict,
}: {
  failure: ApiFailure | null
  conflict: string
}) {
  const common = useCompanyCopy()
  if (!failure) return null
  return (
    <AuthAlert>
      {failure.status === 409 ? conflict : companyErrorMessage(failure, common)}
    </AuthAlert>
  )
}
