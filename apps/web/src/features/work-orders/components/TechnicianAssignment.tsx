import { Search } from 'lucide-react'
import { useCallback, useState } from 'react'
import type { FormEvent } from 'react'

import { Link } from 'react-router'

import { AuthButton, AuthField } from '@/features/auth/components/AuthControls'
import { useAuth } from '@/features/auth/hooks/useAuth'
import type { useAuthAction } from '@/features/auth/hooks/useAuthAction'
import { Pagination, RemotePanel } from '@/features/companies/components/CompanyUi'
import { useRemoteResource } from '@/features/companies/hooks/useRemoteResource'
import { RequestTextArea } from '@/features/service-requests/components/RequestUi'
import { field } from '@/features/service-requests/utils/requestForm'

import { workOrderApi } from '../api/workOrderApi'
import { useWorkOrderCopy } from '../hooks/useWorkOrderCopy'
import type { Technician, WorkOrderDetails } from '../types/workOrders'
import { orderFieldError } from '../utils/workOrderForm'

export function TechnicianAssignment({
  companyId,
  record,
  action,
  onUpdated,
}: {
  companyId: string
  record: WorkOrderDetails
  action: ReturnType<typeof useAuthAction>
  onUpdated: () => void
}) {
  const copy = useWorkOrderCopy()
  const { session } = useAuth()
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<Technician | null>(null)
  const load = useCallback(
    (signal: AbortSignal) => workOrderApi.technicians(companyId, search, page, signal),
    [companyId, search, page],
  )
  const { resource, reload } = useRemoteResource(
    JSON.stringify([session.user?.id, companyId, search, page]),
    load,
  )
  const { pending, failure, run, showValidationErrors } = action
  const isReassignment = record.assigned_technician !== null
  const label = isReassignment ? copy.reassign : copy.assign

  function applySearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSearch(field(new FormData(event.currentTarget), 'search'))
    setPage(1)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selected || selected.id === record.assigned_technician?.id) return
    const reason = field(new FormData(event.currentTarget), 'reason') || null
    if (isReassignment && !reason) {
      showValidationErrors({ reason: [copy.invalidField] })
      return
    }
    void run(async () => {
      await workOrderApi.assign(companyId, record.id, { membership_id: selected.id, reason })
      onUpdated()
    })
  }

  return (
    <section className="management-surface work-order-assignment">
      <header className="management-section-header">
        <h2>{copy.assignment}</h2>
      </header>
      <p className="request-muted">
        {copy.technician}: {record.assigned_technician?.name ?? copy.unassigned}
      </p>
      <form className="request-picker-search" onSubmit={applySearch}>
        <AuthField
          label={copy.searchTechnician}
          type="search"
          name="search"
          maxLength={100}
          disabled={pending}
        />
        <AuthButton type="submit" variant="secondary" disabled={pending}>
          <Search size={16} aria-hidden="true" />
          {copy.filter}
        </AuthButton>
      </form>
      <form className="request-action-form" onSubmit={submit}>
        <fieldset disabled={pending}>
          <RemotePanel resource={resource} retry={reload}>
            {({ items, pagination }) => {
              const available = items.filter((item) => item.id !== record.assigned_technician?.id)
              return (
                <>
                  <label className="request-select-label">
                    {copy.selectTechnician}
                    <select
                      value={selected?.id ?? ''}
                      required
                      aria-invalid={Boolean(orderFieldError(failure, 'membership_id', copy))}
                      onChange={(event) => {
                        const id = event.target.value
                        setSelected(
                          available.find((item) => item.id === id) ??
                            (selected?.id === id ? selected : null),
                        )
                      }}
                    >
                      <option value="">{copy.selectTechnician}</option>
                      {selected && !available.some((item) => item.id === selected.id) && (
                        <option value={selected.id}>{selected.name}</option>
                      )}
                      {available.map((item) => (
                        <option value={item.id} key={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  {available.length === 0 && (
                    <div>
                      <p className="request-muted">{copy.noTechnicians}</p>
                      <Link
                        className="management-link"
                        to={`/app/workspaces/${encodeURIComponent(companyId)}/technicians`}
                      >
                        {copy.technicianDirectory}
                      </Link>
                    </div>
                  )}
                  <Pagination metadata={pagination} setPage={setPage} />
                </>
              )
            }}
          </RemotePanel>
          {selected && (
            <p className="request-muted">
              {copy.selectedTechnician}: {selected.name}
            </p>
          )}
          {orderFieldError(failure, 'membership_id', copy) && (
            <p className="auth-field-error">{copy.invalidField}</p>
          )}
          <RequestTextArea
            label={isReassignment ? copy.reason : copy.reasonOptional}
            name="reason"
            maxLength={2000}
            required={isReassignment}
            rows={3}
            error={orderFieldError(failure, 'reason', copy)}
          />
          <AuthButton
            type="submit"
            pending={pending}
            disabled={!selected || resource.status !== 'ready'}
          >
            {label}
          </AuthButton>
        </fieldset>
      </form>
    </section>
  )
}
