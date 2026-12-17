import { Download, FileText, Image, Paperclip, Trash2, Upload } from 'lucide-react'
import { useCallback, useState } from 'react'
import type { FormEvent } from 'react'
import { AuthAlert, AuthButton, AuthField } from '@/features/auth/components/AuthControls'
import type { useAuthAction } from '@/features/auth/hooks/useAuthAction'
import { RemotePanel } from '@/features/companies/components/CompanyUi'
import { useRemoteResource } from '@/features/companies/hooks/useRemoteResource'
import { usePreferences } from '@/shared/hooks/usePreferences'
import { attachmentApi } from '../api/attachmentApi'
import { useAttachmentCopy } from '../hooks/useAttachmentCopy'
import type { AttachmentCategory, WorkReportAttachment } from '../types/attachments'
import { ReportError } from './ReportUi'

type Props = {
  companyId: string
  reportId: string
  version: number
  canEdit: boolean
  disabled: boolean
  action: ReturnType<typeof useAuthAction>
  onUpdated: () => void
  onRefresh: () => void
}

const categories: AttachmentCategory[] = ['before', 'after', 'document', 'other']
const imageTypes = ['image/jpeg', 'image/png', 'image/webp']

function saveDownload(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  document.body.append(anchor)
  try {
    anchor.click()
  } finally {
    anchor.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
}

export function ReportAttachments({
  companyId,
  reportId,
  version,
  canEdit,
  disabled,
  action,
  onUpdated,
  onRefresh,
}: Props) {
  const copy = useAttachmentCopy()
  const { locale } = usePreferences()
  const [category, setCategory] = useState<AttachmentCategory>('before')
  const [file, setFile] = useState<File | null>(null)
  const [invalid, setInvalid] = useState(false)
  const [removeId, setRemoveId] = useState<string | null>(null)
  const load = useCallback(
    (signal: AbortSignal) => attachmentApi.list(companyId, reportId, signal),
    [companyId, reportId],
  )
  const { resource, reload } = useRemoteResource(
    JSON.stringify([companyId, reportId, version]),
    load,
  )
  const busy = action.pending || disabled
  const isPhoto = category === 'before' || category === 'after'

  function refreshAttachments() {
    setFile(null)
    setInvalid(false)
    setRemoveId(null)
    reload()
  }

  function formatSize(bytes: number) {
    return bytes >= 1024 * 1024
      ? `${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(bytes / (1024 * 1024))} MiB`
      : `${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(bytes / 1024)} KiB`
  }

  function download(item: WorkReportAttachment) {
    if (busy) return
    void action.run(async () => {
      const blob = await attachmentApi.download(companyId, reportId, item.id)
      saveDownload(blob, item.name)
    })
  }

  return (
    <section className="management-surface report-attachments">
      <header className="management-section-header">
        <h2>
          <Paperclip size={19} aria-hidden="true" />
          {copy.title}
        </h2>
        <AuthButton type="button" variant="secondary" disabled={busy} onClick={refreshAttachments}>
          {copy.refresh}
        </AuthButton>
      </header>
      <p className="request-muted">{copy.description}</p>
      <ReportError failure={action.failure} />
      <RemotePanel resource={resource} retry={refreshAttachments}>
        {(listing) => {
          const stale = listing.report_version !== version
          const editable = canEdit && listing.editable && !stale
          const full = listing.items.length >= listing.max_files
          function submit(event: FormEvent<HTMLFormElement>) {
            event.preventDefault()
            if (!editable || full || busy) return
            const allowed =
              file &&
              (imageTypes.includes(file.type) || (!isPhoto && file.type === 'application/pdf'))
            if (!file || !allowed || file.size <= 0 || file.size > listing.max_file_bytes) {
              setInvalid(true)
              return
            }
            setInvalid(false)
            void action.run(async () => {
              await attachmentApi.upload(companyId, reportId, file, category, version)
              onUpdated()
            })
          }
          function remove(item: WorkReportAttachment) {
            if (!editable || busy || removeId !== item.id) return
            void action.run(async () => {
              await attachmentApi.remove(companyId, reportId, item.id, version)
              onUpdated()
            })
          }
          return (
            <>
              <p className="request-muted">
                {listing.items.length} / {listing.max_files} {copy.count} · {copy.limit}:{' '}
                {formatSize(listing.max_file_bytes)}
              </p>
              {stale ? (
                <div className="attachment-notice">
                  <AuthAlert tone="info">{copy.stale}</AuthAlert>
                  <AuthButton type="button" variant="secondary" disabled={busy} onClick={onRefresh}>
                    {copy.refreshReport}
                  </AuthButton>
                </div>
              ) : (
                !editable && <p className="auth-hint">{copy.readOnly}</p>
              )}
              {listing.items.length === 0 ? (
                <p className="request-muted">{copy.empty}</p>
              ) : (
                <ul className="attachment-list">
                  {listing.items.map((item) => {
                    const Icon = imageTypes.includes(item.mime_type) ? Image : FileText
                    return (
                      <li key={item.id}>
                        <div className="attachment-file">
                          <Icon size={22} aria-hidden="true" />
                          <div className="attachment-file-details">
                            <strong>{item.name}</strong>
                            <span>
                              {copy.categories[item.category]} · {formatSize(item.size_bytes)} ·{' '}
                              {copy.version} {item.added_version}
                            </span>
                          </div>
                        </div>
                        <div className="management-actions">
                          <AuthButton
                            type="button"
                            variant="secondary"
                            disabled={busy}
                            onClick={() => download(item)}
                            aria-label={`${copy.download}: ${item.name}`}
                          >
                            <Download size={16} aria-hidden="true" />
                            {copy.download}
                          </AuthButton>
                          {editable && (
                            <AuthButton
                              type="button"
                              variant="secondary"
                              disabled={busy}
                              onClick={() => setRemoveId(item.id)}
                              aria-label={`${copy.remove}: ${item.name}`}
                            >
                              <Trash2 size={16} aria-hidden="true" />
                              {copy.remove}
                            </AuthButton>
                          )}
                        </div>
                        {editable && removeId === item.id && (
                          <div className="attachment-confirm">
                            <p>{copy.confirmRemove}</p>
                            <div className="management-actions">
                              <AuthButton
                                type="button"
                                variant="secondary"
                                disabled={busy}
                                onClick={() => setRemoveId(null)}
                              >
                                {copy.cancel}
                              </AuthButton>
                              <AuthButton
                                type="button"
                                pending={action.pending}
                                disabled={disabled}
                                onClick={() => remove(item)}
                              >
                                {copy.confirm}
                              </AuthButton>
                            </div>
                          </div>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
              {editable &&
                (full ? (
                  <p className="auth-hint">{copy.full}</p>
                ) : (
                  <form className="attachment-upload management-form" onSubmit={submit}>
                    {invalid && <AuthAlert>{copy.invalidFile}</AuthAlert>}
                    <div className="attachment-fields">
                      <label className="request-select-label">
                        {copy.category}
                        <select
                          value={category}
                          disabled={busy}
                          onChange={(event) => {
                            setCategory(
                              categories.find((value) => value === event.target.value) ?? 'before',
                            )
                            setInvalid(false)
                          }}
                        >
                          {categories.map((value) => (
                            <option key={value} value={value}>
                              {copy.categories[value]}
                            </option>
                          ))}
                        </select>
                      </label>
                      <AuthField
                        type="file"
                        label={copy.file}
                        accept={
                          isPhoto
                            ? imageTypes.join(',')
                            : [...imageTypes, 'application/pdf'].join(',')
                        }
                        disabled={busy}
                        onChange={(event) => {
                          setFile(event.target.files?.[0] ?? null)
                          setInvalid(false)
                        }}
                      />
                    </div>
                    <div>
                      <AuthButton
                        type="submit"
                        pending={action.pending}
                        disabled={disabled || !file}
                      >
                        <Upload size={17} aria-hidden="true" />
                        {copy.upload}
                      </AuthButton>
                    </div>
                  </form>
                ))}
            </>
          )
        }}
      </RemotePanel>
    </section>
  )
}
