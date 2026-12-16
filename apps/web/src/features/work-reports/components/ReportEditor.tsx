import { Plus, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { AuthAlert, AuthButton, AuthField } from '@/features/auth/components/AuthControls'
import { useAuthAction } from '@/features/auth/hooks/useAuthAction'
import { RequestTextArea } from '@/features/service-requests/components/RequestUi'
import { reportApi } from '../api/reportApi'
import { useReportCopy } from '../hooks/useReportCopy'
import { reportPath, orderReportsPath } from '../types/workReports'
import type { WorkReport } from '../types/workReports'
import {
  reportFieldError,
  reportInput,
  totalMinutes,
  validMaterials,
  validTimeRows,
} from '../utils/reportForm'
import type { MaterialRow, TimeRow } from '../utils/reportForm'
import { ReportDuration, ReportError } from './ReportUi'

export function ReportEditor({
  companyId,
  orderId,
  existing,
}: {
  companyId: string
  orderId: string
  existing?: WorkReport
}) {
  const copy = useReportCopy()
  const navigate = useNavigate()
  const { pending, failure, run, showValidationErrors } = useAuthAction()
  const [today] = useState(() => new Date().toISOString().slice(0, 10))
  const [times, setTimes] = useState<TimeRow[]>(
    () =>
      existing?.time_entries.map((row, index) => ({
        key: index,
        date: row.date,
        kind: row.kind,
        minutes: String(row.minutes),
        description: row.description ?? '',
      })) ?? [],
  )
  const [materials, setMaterials] = useState<MaterialRow[]>(
    () => existing?.materials.map((row, index) => ({ key: index, ...row })) ?? [],
  )
  const nextKey = useRef(1000)
  const total = totalMinutes(times)
  function addTime() {
    const key = nextKey.current++
    setTimes((previous) => [
      ...previous,
      { key, date: today, kind: 'labor', minutes: '', description: '' },
    ])
  }
  function addMaterial() {
    const key = nextKey.current++
    setMaterials((previous) => [...previous, { key, description: '', quantity: '1', unit: '' }])
  }
  function changeTime(key: number, patch: Partial<Omit<TimeRow, 'key'>>) {
    setTimes((previous) => previous.map((row) => (row.key === key ? { ...row, ...patch } : row)))
  }
  function changeMaterial(key: number, patch: Partial<Omit<MaterialRow, 'key'>>) {
    setMaterials((previous) =>
      previous.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    )
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const input = reportInput(new FormData(event.currentTarget), times, materials)
    if (!input.summary || !validTimeRows(times, today) || !validMaterials(materials)) {
      showValidationErrors({
        ...(!input.summary ? { summary: [copy.invalidField] } : {}),
        ...(!validTimeRows(times, today) ? { time_entries: [copy.timeExceeded] } : {}),
        ...(!validMaterials(materials) ? { materials: [copy.invalidField] } : {}),
      })
      return
    }
    void run(async () => {
      const updated = existing
        ? await reportApi.update(companyId, existing.id, { ...input, version: existing.version })
        : await reportApi.create(companyId, { ...input, work_order_id: orderId })
      void navigate(reportPath(companyId, updated.id), { replace: true })
    })
  }
  return (
    <section className="management-surface management-form-surface report-editor">
      <ReportError failure={failure} />
      {existing?.review_reason && (
        <AuthAlert tone="info">
          {copy.reviewReason}: {existing.review_reason}
        </AuthAlert>
      )}
      <form className="management-form" onSubmit={submit}>
        <fieldset disabled={pending}>
          <label className="request-select-label">
            {copy.outcome}
            <select name="outcome" defaultValue={existing?.outcome ?? 'progress'}>
              <option value="progress">{copy.outcomes.progress}</option>
              <option value="completed">{copy.outcomes.completed}</option>
            </select>
          </label>
          <p className="auth-hint">{copy.outcomeHint}</p>
          <RequestTextArea
            name="summary"
            label={copy.summary}
            defaultValue={existing?.summary ?? ''}
            required
            rows={5}
            maxLength={5000}
            error={reportFieldError(failure, 'summary', copy.invalidField)}
          />
          <RequestTextArea
            name="notes"
            label={copy.notes}
            defaultValue={existing?.notes ?? ''}
            rows={3}
            maxLength={5000}
            error={reportFieldError(failure, 'notes', copy.invalidField)}
          />
          <section className="report-editor-section">
            <header className="report-editor-heading">
              <div>
                <h2>{copy.timeEntries}</h2>
                <p className="auth-hint">{copy.timeHint}</p>
              </div>
              <strong>
                {copy.total}: <ReportDuration minutes={total} />
              </strong>
            </header>
            {reportFieldError(failure, 'time_entries', copy.timeExceeded) && (
              <AuthAlert>{copy.timeExceeded}</AuthAlert>
            )}
            {times.length === 0 && <p className="request-muted">{copy.noTime}</p>}
            <div className="report-form-rows">
              {times.map((row, index) => (
                <fieldset key={row.key} className="report-form-row">
                  <div className="report-row-controls">
                    <AuthField
                      label={copy.timeDate}
                      type="date"
                      value={row.date}
                      max={today}
                      required
                      onChange={(e) => changeTime(row.key, { date: e.target.value })}
                      error={reportFieldError(
                        failure,
                        `time_entries.${index}.date`,
                        copy.invalidField,
                      )}
                    />
                    <label className="request-select-label">
                      {copy.timeKind}
                      <select
                        value={row.kind}
                        onChange={(e) =>
                          changeTime(row.key, {
                            kind: e.target.value === 'travel' ? 'travel' : 'labor',
                          })
                        }
                      >
                        <option value="labor">{copy.timeKinds.labor}</option>
                        <option value="travel">{copy.timeKinds.travel}</option>
                      </select>
                    </label>
                    <AuthField
                      type="number"
                      label={copy.minutes}
                      inputMode="numeric"
                      min={1}
                      max={1440}
                      step={1}
                      required
                      value={row.minutes}
                      onChange={(e) => changeTime(row.key, { minutes: e.target.value })}
                      error={reportFieldError(
                        failure,
                        `time_entries.${index}.minutes`,
                        copy.invalidField,
                      )}
                    />
                    <button
                      type="button"
                      className="report-remove"
                      aria-label={`${copy.remove}: ${copy.timeEntries} ${index + 1}`}
                      onClick={() =>
                        setTimes((previous) => previous.filter((item) => item.key !== row.key))
                      }
                    >
                      <Trash2 size={17} aria-hidden="true" />
                      {copy.remove}
                    </button>
                  </div>
                  <AuthField
                    label={copy.description}
                    maxLength={500}
                    value={row.description}
                    onChange={(e) => changeTime(row.key, { description: e.target.value })}
                    error={reportFieldError(
                      failure,
                      `time_entries.${index}.description`,
                      copy.invalidField,
                    )}
                  />
                </fieldset>
              ))}
            </div>
            <AuthButton
              type="button"
              variant="secondary"
              disabled={times.length >= 100}
              onClick={addTime}
            >
              <Plus size={17} aria-hidden="true" />
              {copy.addTime}
            </AuthButton>
            {times.length >= 100 && <p className="auth-hint">{copy.rowLimit}</p>}
          </section>
          <section className="report-editor-section">
            <h2>{copy.materials}</h2>
            {reportFieldError(failure, 'materials', copy.invalidField) && (
              <AuthAlert>{copy.invalidField}</AuthAlert>
            )}
            {materials.length === 0 && <p className="request-muted">{copy.noMaterials}</p>}
            <div className="report-form-rows">
              {materials.map((row, index) => (
                <fieldset
                  className="report-form-row report-row-controls report-material-row"
                  key={row.key}
                >
                  <AuthField
                    label={copy.materialName}
                    required
                    maxLength={200}
                    value={row.description}
                    onChange={(e) => changeMaterial(row.key, { description: e.target.value })}
                    error={reportFieldError(
                      failure,
                      `materials.${index}.description`,
                      copy.invalidField,
                    )}
                  />
                  <AuthField
                    label={copy.quantity}
                    required
                    inputMode="decimal"
                    maxLength={10}
                    value={row.quantity}
                    onChange={(e) => changeMaterial(row.key, { quantity: e.target.value })}
                    error={reportFieldError(
                      failure,
                      `materials.${index}.quantity`,
                      copy.invalidField,
                    )}
                  />
                  <AuthField
                    label={copy.unit}
                    required
                    maxLength={20}
                    value={row.unit}
                    onChange={(e) => changeMaterial(row.key, { unit: e.target.value })}
                    error={reportFieldError(failure, `materials.${index}.unit`, copy.invalidField)}
                  />
                  <button
                    type="button"
                    className="report-remove"
                    aria-label={`${copy.remove}: ${copy.materials} ${index + 1}`}
                    onClick={() =>
                      setMaterials((previous) => previous.filter((item) => item.key !== row.key))
                    }
                  >
                    <Trash2 size={17} aria-hidden="true" />
                    {copy.remove}
                  </button>
                </fieldset>
              ))}
            </div>
            <AuthButton
              type="button"
              variant="secondary"
              disabled={materials.length >= 100}
              onClick={addMaterial}
            >
              <Plus size={17} aria-hidden="true" />
              {copy.addMaterial}
            </AuthButton>
            {materials.length >= 100 && <p className="auth-hint">{copy.rowLimit}</p>}
          </section>
          <div className="management-actions">
            <AuthButton type="submit" pending={pending}>
              {existing ? copy.saveChanges : copy.save}
            </AuthButton>
            <Link
              className="auth-button auth-button--secondary"
              to={
                existing ? reportPath(companyId, existing.id) : orderReportsPath(companyId, orderId)
              }
            >
              {copy.back}
            </Link>
          </div>
        </fieldset>
      </form>
    </section>
  )
}
