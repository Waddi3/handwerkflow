import { useCallback, useState } from 'react'
import type { FormEvent } from 'react'
import { AuthButton, AuthField } from '@/features/auth/components/AuthControls'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { RemotePanel } from '@/features/companies/components/CompanyUi'
import { useRemoteResource } from '@/features/companies/hooks/useRemoteResource'
import { field } from '@/features/service-requests/utils/requestForm'
import { technicianApi } from '@/features/technicians/api/technicianApi'
import type { TechnicianProfile } from '@/features/technicians/types/technicians'
import { useSchedulingCopy } from '../hooks/useSchedulingCopy'

export function CalendarTechnicianFilter({
  companyId,
  selected,
  onChange,
}: {
  companyId: string
  selected: string
  onChange: (id: string) => void
}) {
  const copy = useSchedulingCopy()
  const { session } = useAuth()
  const [search, setSearch] = useState('')
  const [selectedName, setSelectedName] = useState('')
  const load = useCallback(
    async (signal: AbortSignal) => {
      const first = await technicianApi.list(companyId, { search, status: '' }, 1, signal)
      const items: TechnicianProfile[] = [...first.items]
      const limit = Math.min(first.pagination.last_page, 10)
      for (let page = 2; page <= limit; page += 1) {
        signal.throwIfAborted()
        const next = await technicianApi.list(companyId, { search, status: '' }, page, signal)
        items.push(...next.items)
      }
      return { items, truncated: first.pagination.last_page > limit }
    },
    [companyId, search],
  )
  const { resource, reload } = useRemoteResource(
    JSON.stringify([session.user?.id, companyId, search]),
    load,
  )
  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSearch(field(new FormData(event.currentTarget), 'search'))
  }
  return (
    <div className="calendar-technician-filter">
      <form className="calendar-inline-form" onSubmit={apply}>
        <AuthField label={copy.searchTechnician} type="search" name="search" maxLength={100} />
        <AuthButton type="submit" variant="secondary">
          {copy.search}
        </AuthButton>
      </form>
      <RemotePanel resource={resource} retry={reload}>
        {({ items, truncated }) => (
          <>
            <label className="request-select-label">
              {copy.technician}
              <select
                value={selected}
                onChange={(event) => {
                  const memberId = event.target.value
                  setSelectedName(items.find((p) => p.membership_id === memberId)?.name ?? '')
                  onChange(memberId)
                }}
              >
                <option value="">{copy.allTechnicians}</option>
                {selected && !items.some((item) => item.membership_id === selected) && (
                  <option value={selected}>{selectedName || selected}</option>
                )}
                {items.map((item) => (
                  <option key={item.id} value={item.membership_id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            {truncated && <p className="auth-hint">{copy.technicianLimit}</p>}
          </>
        )}
      </RemotePanel>
    </div>
  )
}
