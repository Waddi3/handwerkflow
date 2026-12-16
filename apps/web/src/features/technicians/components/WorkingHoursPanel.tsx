import { useState } from 'react'
import type { FormEvent } from 'react'
import { AuthAlert, AuthButton, AuthField } from '@/features/auth/components/AuthControls'
import { useAuthAction } from '@/features/auth/hooks/useAuthAction'
import { technicianApi } from '../api/technicianApi'
import { useTechnicianCopy } from '../hooks/useTechnicianCopy'
import type { WorkingHour } from '../types/technicians'
import { validHours } from '../utils/technicianForm'
import { TechnicianError } from './TechnicianUi'

interface Row extends WorkingHour {
  key: number
}
export function WorkingHoursPanel({
  companyId,
  id,
  hours,
  timezone,
  manage,
  onUpdated,
}: {
  companyId: string
  id: string
  hours: WorkingHour[]
  timezone: string
  manage: boolean
  onUpdated: () => void
}) {
  const copy = useTechnicianCopy()
  const [rows, setRows] = useState<Row[]>(() => hours.map((hour, key) => ({ ...hour, key })))
  const [nextKey, setNextKey] = useState(hours.length)
  const [confirm, setConfirm] = useState(false)
  const [invalid, setInvalid] = useState(false)
  const { pending, failure, run } = useAuthAction()
  function update(key: number, patch: Partial<WorkingHour>) {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)))
    setInvalid(false)
    setConfirm(false)
  }
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const input = rows.map(({ weekday, starts_at, ends_at }) => ({ weekday, starts_at, ends_at }))
    if (!validHours(input)) {
      setInvalid(true)
      return
    }
    if (hours.length > 0 && input.length === 0 && !confirm) {
      setConfirm(true)
      return
    }
    setInvalid(false)
    void run(async () => {
      await technicianApi.updateHours(companyId, id, input)
      onUpdated()
    })
  }
  return (
    <section className="management-surface technician-section">
      <h2>{copy.hours}</h2>
      <p className="request-muted">{timezone}</p>
      {manage ? (
        <form className="technician-section" onSubmit={save}>
          <p className="request-muted">{copy.hoursHint}</p>
          <TechnicianError failure={failure} conflict={copy.hoursError} />
          {invalid && <AuthAlert>{copy.hoursError}</AuthAlert>}
          <fieldset disabled={pending} className="technician-hours">
            {rows.map((row) => (
              <div key={row.key} className="technician-hour-row">
                <label className="request-select-label">
                  {copy.day}
                  <select
                    value={row.weekday}
                    onChange={(event) => update(row.key, { weekday: Number(event.target.value) })}
                  >
                    {copy.days.map((day, index) => (
                      <option key={day} value={index + 1}>
                        {day}
                      </option>
                    ))}
                  </select>
                </label>
                <AuthField
                  label={copy.start}
                  type="time"
                  required
                  value={row.starts_at}
                  onChange={(event) => update(row.key, { starts_at: event.target.value })}
                />
                <AuthField
                  label={copy.end}
                  type="time"
                  required
                  value={row.ends_at}
                  onChange={(event) => update(row.key, { ends_at: event.target.value })}
                />
                <AuthButton
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setRows((current) => current.filter((entry) => entry.key !== row.key))
                    setConfirm(false)
                    setInvalid(false)
                  }}
                >
                  {copy.remove}
                </AuthButton>
              </div>
            ))}
            {rows.length === 0 && <p className="request-muted">{copy.noHours}</p>}
            <div className="management-actions">
              <AuthButton
                type="button"
                variant="secondary"
                disabled={rows.length >= 28}
                onClick={() => {
                  setRows((current) => [
                    ...current,
                    { key: nextKey, weekday: 1, starts_at: '08:00', ends_at: '17:00' },
                  ])
                  setNextKey((key) => key + 1)
                  setConfirm(false)
                }}
              >
                {copy.addWindow}
              </AuthButton>
              {rows.length > 0 && (
                <AuthButton
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setRows([])
                    setConfirm(false)
                    setInvalid(false)
                  }}
                >
                  {copy.clearHours}
                </AuthButton>
              )}
              <AuthButton type="submit" pending={pending}>
                {confirm ? copy.confirmClear : copy.saveHours}
              </AuthButton>
            </div>
          </fieldset>
        </form>
      ) : hours.length ? (
        <dl className="technician-week">
          {copy.days.map((day, i) => (
            <div key={day}>
              <dt>{day}</dt>
              <dd>
                {hours
                  .filter((hour) => hour.weekday === i + 1)
                  .map((hour) => `${hour.starts_at}–${hour.ends_at}`)
                  .join(', ') || '—'}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p>{copy.noHours}</p>
      )}
    </section>
  )
}
