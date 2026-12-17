import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PreferencesProvider } from '@/app/providers/PreferencesProvider'
import { useAuthAction } from '@/features/auth/hooks/useAuthAction'
import { deAttachments as copy } from '@/i18n/locales/de/attachments'
import { attachmentApi } from '../api/attachmentApi'
import type { AttachmentListing, WorkReportAttachment } from '../types/attachments'
import { ReportAttachments } from './ReportAttachments'

vi.mock('../api/attachmentApi', () => ({
  attachmentApi: { list: vi.fn(), upload: vi.fn(), remove: vi.fn(), download: vi.fn() },
}))

const item: WorkReportAttachment = {
  id: 'a',
  category: 'before',
  name: 'before.png',
  mime_type: 'image/png',
  size_bytes: 2048,
  added_version: 2,
  created_at: null,
}
const listing: AttachmentListing = {
  items: [item],
  report_version: 3,
  editable: true,
  max_files: 10,
  max_file_bytes: 10485760,
}
const onUpdated = vi.fn()
const onRefresh = vi.fn()

function Harness({ canEdit = true, disabled = false }: { canEdit?: boolean; disabled?: boolean }) {
  const action = useAuthAction()
  return (
    <ReportAttachments
      companyId="c"
      reportId="r"
      version={3}
      canEdit={canEdit}
      disabled={disabled}
      action={action}
      onUpdated={onUpdated}
      onRefresh={onRefresh}
    />
  )
}

function mount(canEdit = true, disabled = false) {
  return render(
    <PreferencesProvider>
      <Harness canEdit={canEdit} disabled={disabled} />
    </PreferencesProvider>,
  )
}

beforeEach(() => {
  localStorage.clear()
  vi.resetAllMocks()
  vi.mocked(attachmentApi.list).mockResolvedValue(listing)
  vi.mocked(attachmentApi.upload).mockResolvedValue({ ...listing, report_version: 4 })
  vi.mocked(attachmentApi.remove).mockResolvedValue({ ...listing, items: [], report_version: 4 })
})

describe('report attachments', () => {
  it('lists private evidence without rendering public file URLs', async () => {
    mount()
    expect(await screen.findByText(item.name)).toBeVisible()
    expect(screen.getByText(new RegExp(copy.categories.before + ' ·'))).toBeVisible()
    expect(attachmentApi.list).toHaveBeenCalledWith('c', 'r', expect.any(AbortSignal))
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })
  it('uploads a file and refreshes the parent report revision', async () => {
    mount()
    const file = new File(['image'], 'after.png', { type: 'image/png' })
    await userEvent.selectOptions(await screen.findByLabelText(copy.category), 'after')
    await userEvent.upload(screen.getByLabelText(copy.file), file)
    await userEvent.click(screen.getByRole('button', { name: copy.upload }))
    await waitFor(() =>
      expect(attachmentApi.upload).toHaveBeenCalledWith('c', 'r', file, 'after', 3),
    )
    await waitFor(() => expect(onUpdated).toHaveBeenCalledTimes(1))
  })
  it('rejects a PDF selected for a before photo', async () => {
    mount()
    const user = userEvent.setup({ applyAccept: false })
    await user.upload(
      await screen.findByLabelText(copy.file),
      new File(['pdf'], 'a.pdf', { type: 'application/pdf' }),
    )
    await user.click(screen.getByRole('button', { name: copy.upload }))
    expect(screen.getByRole('alert')).toHaveTextContent(copy.invalidFile)
    expect(attachmentApi.upload).not.toHaveBeenCalled()
  })
  it('does not allow writers to modify a stale version', async () => {
    vi.mocked(attachmentApi.list).mockResolvedValue({ ...listing, report_version: 4 })
    mount()
    expect(await screen.findByText(copy.stale)).toBeVisible()
    expect(screen.queryByLabelText(copy.file)).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: `${copy.remove}: ${item.name}` }),
    ).not.toBeInTheDocument()
  })
  it('shows downloads but no writes to the reviewer', async () => {
    mount(false)
    expect(
      await screen.findByRole('button', { name: `${copy.download}: ${item.name}` }),
    ).toBeVisible()
    expect(screen.queryByLabelText(copy.file)).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: `${copy.remove}: ${item.name}` }),
    ).not.toBeInTheDocument()
  })
  it('requires confirmation before removing a file', async () => {
    mount()
    await userEvent.click(
      await screen.findByRole('button', { name: `${copy.remove}: ${item.name}` }),
    )
    expect(attachmentApi.remove).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: copy.confirm }))
    await waitFor(() => expect(attachmentApi.remove).toHaveBeenCalledWith('c', 'r', 'a', 3))
    await waitFor(() => expect(onUpdated).toHaveBeenCalledTimes(1))
  })
  it('blocks uploads at the attachment limit', async () => {
    vi.mocked(attachmentApi.list).mockResolvedValue({ ...listing, max_files: 1 })
    mount()
    expect(await screen.findByText(copy.full)).toBeVisible()
    expect(screen.queryByLabelText(copy.file)).not.toBeInTheDocument()
  })
  it('disables attachment actions during a report transition', async () => {
    mount(true, true)
    expect(await screen.findByLabelText(copy.file)).toBeDisabled()
    expect(screen.getByRole('button', { name: `${copy.remove}: ${item.name}` })).toBeDisabled()
  })
})
