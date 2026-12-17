import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { PreferencesProvider } from '@/app/providers/PreferencesProvider'
import { AuthContext } from '@/features/auth/context/AuthContext'
import type { AuthUser } from '@/features/auth/types/auth'
import type { Workspace } from '@/features/companies/types/companies'
import { deCompanies } from '@/i18n/locales/de/companies'
import { deNotifications as copy } from '@/i18n/locales/de/notifications'

import { notificationApi } from '../api/notificationApi'
import { NotificationBell } from '../components/NotificationBell'
import { NotificationProvider } from '../context/NotificationProvider'
import type { NotificationPage, WorkspaceNotification } from '../types/notifications'
import NotificationsPage from './NotificationsPage'

vi.mock('../api/notificationApi', () => ({
  notificationApi: { list: vi.fn(), unreadCount: vi.fn(), read: vi.fn(), readAll: vi.fn() },
}))

const account: AuthUser = {
  id: 'user',
  first_name: 'Anna',
  last_name: 'Beispiel',
  full_name: 'Anna Beispiel',
  email: 'anna@example.test',
  email_verified: true,
  is_super_admin: false,
  has_password: true,
  google_linked: false,
}
const workspace: Workspace = {
  membership_id: 'm',
  company: { id: 'c', name: 'Nordwerk Service', slug: 'nordwerk' },
  roles: ['technician'],
}
const created = '2026-12-17T10:00:00Z'
const order: WorkspaceNotification = {
  id: 'n1',
  type: 'order_assigned',
  target_kind: 'work_order',
  target_id: 'order',
  created_at: created,
  read_at: null,
}
const report: WorkspaceNotification = {
  id: 'n2',
  type: 'report_approved',
  target_kind: 'work_report',
  target_id: 'report',
  created_at: created,
  read_at: created,
}
const base = '/app/workspaces/c'

function response(
  items: WorkspaceNotification[],
  unread_count: number,
  page = 1,
  total = items.length,
): NotificationPage {
  return {
    items,
    unread_count,
    pagination: {
      current_page: page,
      last_page: Math.max(1, Math.ceil(total / 20)),
      per_page: 20,
      total,
    },
  }
}

function renderPage(context = workspace) {
  return render(
    <PreferencesProvider>
      <AuthContext.Provider
        value={{
          session: { status: 'authenticated', user: account },
          login: vi.fn(),
          register: vi.fn(),
          logout: vi.fn(),
          refresh: vi.fn(),
        }}
      >
        <MemoryRouter initialEntries={[`${base}/notifications`]}>
          <Routes>
            <Route
              path="/app/workspaces/:companyId"
              element={
                <NotificationProvider companyId={context.company.id}>
                  <NotificationBell companyId={context.company.id} />
                  <Outlet context={context} />
                </NotificationProvider>
              }
            >
              <Route index element={<p>Workspace overview</p>} />
              <Route path="notifications" element={<NotificationsPage />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    </PreferencesProvider>,
  )
}

beforeEach(() => {
  localStorage.clear()
  vi.resetAllMocks()
  vi.mocked(notificationApi.list).mockResolvedValue(response([order, report], 1))
  vi.mocked(notificationApi.unreadCount).mockResolvedValue({ unread_count: 1 })
  vi.mocked(notificationApi.read).mockResolvedValue({ unread_count: 0 })
  vi.mocked(notificationApi.readAll).mockResolvedValue({ unread_count: 0 })
})

describe('workspace notifications', () => {
  it('shows the scoped personal count, localized events and links to the correct targets', async () => {
    renderPage()
    expect(await screen.findByText(copy.types.order_assigned)).toBeVisible()
    expect(screen.getByText(copy.types.report_approved)).toBeVisible()
    expect(
      await screen.findByRole('link', { name: `${copy.title} (${copy.unreadCount}: 1)` }),
    ).toHaveAttribute('href', `${base}/notifications`)
    const orderRow = screen.getByText(copy.types.order_assigned).closest('li')
    const reportRow = screen.getByText(copy.types.report_approved).closest('li')
    if (!orderRow || !reportRow) throw new Error('Missing notification rows')
    expect(within(orderRow).getByRole('link', { name: copy.open })).toHaveAttribute(
      'href',
      `${base}/work-orders/order`,
    )
    expect(within(reportRow).getByRole('link', { name: copy.open })).toHaveAttribute(
      'href',
      `${base}/work-reports/report`,
    )
    expect(within(reportRow).queryByRole('button', { name: copy.readOne })).not.toBeInTheDocument()
  })

  it('filters unread notifications and marks an item as read then refreshes both the inbox and bell', async () => {
    renderPage()
    await screen.findByText(copy.types.order_assigned)
    vi.mocked(notificationApi.list).mockResolvedValueOnce(response([order], 1))
    await userEvent.click(screen.getByRole('button', { name: copy.unread }))
    await screen.findByText(copy.types.order_assigned)
    expect(notificationApi.list).toHaveBeenLastCalledWith('c', 'unread', 1, expect.any(AbortSignal))
    expect(screen.queryByText(copy.types.report_approved)).not.toBeInTheDocument()
    vi.mocked(notificationApi.list).mockResolvedValueOnce(response([], 0))
    vi.mocked(notificationApi.unreadCount).mockResolvedValue({ unread_count: 0 })
    await userEvent.click(screen.getByRole('button', { name: copy.readOne }))
    expect(await screen.findByText(copy.emptyUnread)).toBeVisible()
    expect(notificationApi.read).toHaveBeenCalledWith('c', 'n1')
    expect(
      await screen.findByRole('link', { name: `${copy.title} (${copy.unreadCount}: 0)` }),
    ).toBeVisible()
  })

  it('marks all as read, keeps read history and disables the action when nothing is unread', async () => {
    renderPage()
    await screen.findByText(copy.types.order_assigned)
    vi.mocked(notificationApi.list).mockResolvedValueOnce(
      response([{ ...order, read_at: created }, report], 0),
    )
    vi.mocked(notificationApi.unreadCount).mockResolvedValue({ unread_count: 0 })
    await userEvent.click(screen.getByRole('button', { name: copy.readAll }))
    await waitFor(() => expect(screen.getByRole('button', { name: copy.readAll })).toBeDisabled())
    expect(await screen.findByText(copy.types.order_assigned)).toBeVisible()
    expect(notificationApi.readAll).toHaveBeenCalledWith('c')
    expect(screen.queryByRole('button', { name: copy.readOne })).not.toBeInTheDocument()
  })

  it('keeps unread history and shows an error when the read action fails', async () => {
    renderPage()
    await screen.findByText(copy.types.order_assigned)
    vi.mocked(notificationApi.read).mockRejectedValueOnce(new Error('Network failed'))
    await userEvent.click(screen.getByRole('button', { name: copy.readOne }))
    expect(await screen.findByRole('alert')).toBeVisible()
    expect(screen.getByRole('button', { name: copy.readOne })).toBeEnabled()
    expect(notificationApi.list).toHaveBeenCalledTimes(1)
  })

  it('loads the selected page and returns to page one when the filter changes', async () => {
    vi.mocked(notificationApi.list).mockResolvedValue(response([order], 1, 1, 21))
    renderPage()
    await screen.findByText(copy.types.order_assigned)
    vi.mocked(notificationApi.list).mockResolvedValueOnce(response([report], 1, 2, 21))
    await userEvent.click(screen.getByRole('button', { name: deCompanies.next }))
    expect(await screen.findByText(copy.types.report_approved)).toBeVisible()
    expect(notificationApi.list).toHaveBeenLastCalledWith('c', 'all', 2, expect.any(AbortSignal))
    await userEvent.click(screen.getByRole('button', { name: copy.unread }))
    await waitFor(() =>
      expect(notificationApi.list).toHaveBeenLastCalledWith(
        'c',
        'unread',
        1,
        expect.any(AbortSignal),
      ),
    )
  })

  it('redirects a workspace without an operational role without fetching the inbox', async () => {
    renderPage({ ...workspace, roles: [] })
    expect(await screen.findByText('Workspace overview')).toBeVisible()
    expect(notificationApi.list).not.toHaveBeenCalled()
  })

  it('opens the manager-specific request and appointment destinations', async () => {
    vi.mocked(notificationApi.list).mockResolvedValue(
      response(
        [
          { ...order, type: 'request_received', target_kind: 'service_request', target_id: 'req' },
          {
            ...report,
            type: 'appointment_rescheduled',
            target_kind: 'appointment',
            target_id: 'appt',
          },
        ],
        1,
      ),
    )
    renderPage({ ...workspace, roles: ['company_admin', 'technician'] })
    await screen.findByText(copy.types.request_received)
    const links = screen.getAllByRole('link', { name: copy.open })
    expect(links[0]).toHaveAttribute('href', `${base}/service-requests/req`)
    expect(links[1]).toHaveAttribute('href', `${base}/calendar/appt`)
  })

  it('does not show a count from a previous company or apply a late response from it', async () => {
    let finishOld: (result: { unread_count: number }) => void = () => {}
    vi.mocked(notificationApi.unreadCount).mockImplementation((id) =>
      id === 'old'
        ? new Promise((resolve) => {
            finishOld = resolve
          })
        : Promise.resolve({ unread_count: 3 }),
    )
    function BellScope({ companyId }: { companyId: string }) {
      return (
        <PreferencesProvider>
          <MemoryRouter>
            <NotificationProvider companyId={companyId}>
              <NotificationBell companyId={companyId} />
            </NotificationProvider>
          </MemoryRouter>
        </PreferencesProvider>
      )
    }
    const view = render(<BellScope companyId="old" />)
    const oldSignal = vi.mocked(notificationApi.unreadCount).mock.calls[0]?.[1]
    view.rerender(<BellScope companyId="new" />)
    expect(oldSignal?.aborted).toBe(true)
    expect(
      await screen.findByRole('link', { name: `${copy.title} (${copy.unreadCount}: 3)` }),
    ).toHaveAttribute('href', '/app/workspaces/new/notifications')
    await act(async () => {
      finishOld({ unread_count: 99 })
    })
    expect(screen.queryByText('99')).not.toBeInTheDocument()
  })
})
