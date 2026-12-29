import { sandbox } from '@/features/demo/visit'
import { Suspense } from 'react'
import type { ReactElement } from 'react'
import { Navigate, Outlet } from 'react-router'
import type { RouteObject } from 'react-router'

import { GuestOnly, RequireSession } from '@/features/auth/components/SessionGate'
import { VerifiedManagementGate } from '@/features/companies/components/VerifiedManagementGate'
import { CustomerAccessGate } from '@/features/customers/components/CustomerAccessGate'
import HomePage from '@/features/public-portal/pages/HomePage'
import { RequestAccessGate } from '@/features/service-requests/components/RequestAccessGate'
import { WorkOrderAccessGate } from '@/features/work-orders/components/WorkOrderAccessGate'
import { TechnicianAccessGate } from '@/features/technicians/components/TechnicianAccessGate'
import { AppointmentAccessGate } from '@/features/scheduling/components/AppointmentAccessGate'
import { ReportAccessGate } from '@/features/work-reports/components/ReportAccessGate'
import NotFoundPage from '@/shared/components/pages/NotFoundPage'

import { RouteErrorPage, RoutePending } from './RouteFeedback'

import {
  AccountAccessPage,
  DemoPage,
  FullDemo,
  ForgotPasswordPage,
  LoginPage,
  ProfilePage,
  PersonalSettingsPage,
  CompanySettingsPage,
  RegisterPage,
  ResetPasswordPage,
  VerifyEmailPage,
  CompanyDetailPage,
  CompanyListPage,
  CreateCompanyPage,
  EditCompanyPage,
  InvitationAcceptancePage,
  WorkspaceInvitationsPage,
  WorkspaceMemberPage,
  WorkspaceTeamPage,
  WorkspaceOverviewPage,
  CustomerAddressFormPage,
  CustomerDetailPage,
  CustomerFormPage,
  CustomerListPage,
  PublicRequestPage,
  RequestDetailPage,
  RequestFormPage,
  RequestListPage,
  TrackingPage,
  WorkOrderDetailPage,
  WorkOrderFormPage,
  WorkOrderListPage,
  TechnicianDetailPage,
  TechnicianFormPage,
  TechnicianListPage,
  CalendarPage,
  AppointmentFormPage,
  AppointmentDetailPage,
  ReportListPage,
  ReportDetailPage,
  ReportFormPage,
  PlatformDashboardPage,
  NotificationsPage,
  AuthLayout,
  PublicRequestLayout,
  PlatformLayout,
  WorkspaceLayout,
} from './lazyPages'

function page(element: ReactElement) {
  return <Suspense fallback={<RoutePending />}>{element}</Suspense>
}

export const routes: RouteObject[] = [
  {
    element: <Outlet />,
    errorElement: <RouteErrorPage />,
    children: [
      {
        path: '/',
        element: sandbox ? page(<FullDemo />) : <HomePage />,
      },
      { path: '/demo', element: page(<DemoPage />) },
      {
        element: page(<PublicRequestLayout />),
        children: [
          { path: '/request/:companySlug', element: page(<PublicRequestPage />) },
          { path: '/track', element: page(<TrackingPage />) },
        ],
      },
      {
        element: page(<AuthLayout />),
        children: [
          {
            element: <GuestOnly />,
            children: [
              { path: '/login', element: page(<LoginPage />) },
              { path: '/register', element: page(<RegisterPage />) },
            ],
          },
        ],
      },
      {
        element: page(<AuthLayout variant="focused" />),
        children: [
          {
            element: <GuestOnly />,
            children: [
              { path: '/forgot-password', element: page(<ForgotPasswordPage />) },
              { path: '/reset-password', element: page(<ResetPasswordPage />) },
            ],
          },
          { path: '/invitations/accept', element: page(<InvitationAcceptancePage />) },
          {
            element: <RequireSession />,
            children: [
              { path: '/verify-email', element: page(<VerifyEmailPage />) },
              { path: '/app', element: page(<AccountAccessPage />) },
              { path: '/app/profile', element: page(<ProfilePage />) },
              { path: '/app/settings', element: page(<PersonalSettingsPage />) },
            ],
          },
        ],
      },
      {
        element: <RequireSession />,
        children: [
          {
            element: <VerifiedManagementGate />,
            children: [
              {
                path: '/platform',
                element: page(<PlatformLayout />),
                children: [
                  { index: true, element: <Navigate to="/platform/dashboard" replace /> },
                  { path: 'dashboard', element: page(<PlatformDashboardPage />) },
                  { path: 'companies', element: page(<CompanyListPage />) },
                  { path: 'companies/new', element: page(<CreateCompanyPage />) },
                  { path: 'companies/:companyId', element: page(<CompanyDetailPage />) },
                  { path: 'companies/:companyId/edit', element: page(<EditCompanyPage />) },
                ],
              },
              {
                path: '/app/workspaces/:companyId',
                element: page(<WorkspaceLayout />),
                children: [
                  { index: true, element: page(<WorkspaceOverviewPage />) },
                  { path: 'notifications', element: page(<NotificationsPage />) },
                  { path: 'settings', element: page(<CompanySettingsPage />) },
                  { path: 'invitations', element: page(<WorkspaceInvitationsPage />) },
                  { path: 'members', element: page(<WorkspaceTeamPage />) },
                  { path: 'members/:membershipId', element: page(<WorkspaceMemberPage />) },
                  {
                    element: <ReportAccessGate />,
                    children: [
                      { path: 'work-reports', element: page(<ReportListPage />) },
                      { path: 'work-reports/:reportId', element: page(<ReportDetailPage />) },
                    ],
                  },
                  {
                    element: <ReportAccessGate writerOnly />,
                    children: [
                      { path: 'work-reports/new', element: page(<ReportFormPage />) },
                      { path: 'work-reports/:reportId/edit', element: page(<ReportFormPage />) },
                    ],
                  },
                  {
                    element: <AppointmentAccessGate />,
                    children: [
                      { path: 'calendar', element: page(<CalendarPage />) },
                      { path: 'calendar/:appointmentId', element: page(<AppointmentDetailPage />) },
                    ],
                  },
                  {
                    element: <AppointmentAccessGate managerOnly />,
                    children: [
                      { path: 'calendar/new', element: page(<AppointmentFormPage />) },
                      {
                        path: 'calendar/:appointmentId/reschedule',
                        element: page(<AppointmentFormPage />),
                      },
                    ],
                  },
                  {
                    element: <TechnicianAccessGate mode="directory" />,
                    children: [{ path: 'technicians', element: page(<TechnicianListPage />) }],
                  },
                  {
                    element: <TechnicianAccessGate mode="manage" />,
                    children: [
                      { path: 'technicians/new', element: page(<TechnicianFormPage />) },
                      {
                        path: 'technicians/:technicianId/edit',
                        element: page(<TechnicianFormPage />),
                      },
                    ],
                  },
                  {
                    element: <TechnicianAccessGate mode="own" />,
                    children: [
                      { path: 'technicians/me', element: page(<TechnicianDetailPage own />) },
                    ],
                  },
                  {
                    element: <TechnicianAccessGate mode="view" />,
                    children: [
                      {
                        path: 'technicians/:technicianId',
                        element: page(<TechnicianDetailPage />),
                      },
                    ],
                  },
                  {
                    element: <WorkOrderAccessGate />,
                    children: [
                      { path: 'work-orders', element: page(<WorkOrderListPage />) },
                      { path: 'work-orders/:orderId', element: page(<WorkOrderDetailPage />) },
                      {
                        element: <WorkOrderAccessGate managerOnly />,
                        children: [
                          { path: 'work-orders/new', element: page(<WorkOrderFormPage />) },
                          {
                            path: 'work-orders/:orderId/edit',
                            element: page(<WorkOrderFormPage />),
                          },
                        ],
                      },
                    ],
                  },
                  {
                    element: <RequestAccessGate />,
                    children: [
                      { path: 'service-requests', element: page(<RequestListPage />) },
                      { path: 'service-requests/new', element: page(<RequestFormPage />) },
                      { path: 'service-requests/:requestId', element: page(<RequestDetailPage />) },
                      {
                        path: 'service-requests/:requestId/edit',
                        element: page(<RequestFormPage />),
                      },
                    ],
                  },
                  {
                    element: <CustomerAccessGate />,
                    children: [
                      { path: 'customers', element: page(<CustomerListPage />) },
                      { path: 'customers/new', element: page(<CustomerFormPage />) },
                      { path: 'customers/:customerId', element: page(<CustomerDetailPage />) },
                      { path: 'customers/:customerId/edit', element: page(<CustomerFormPage />) },
                      {
                        path: 'customers/:customerId/addresses/new',
                        element: page(<CustomerAddressFormPage />),
                      },
                      {
                        path: 'customers/:customerId/addresses/:addressId/edit',
                        element: page(<CustomerAddressFormPage />),
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        path: '*',
        element: <NotFoundPage />,
      },
    ],
  },
]
