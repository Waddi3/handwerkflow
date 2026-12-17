import { createBrowserRouter, Navigate } from 'react-router'

import { AuthLayout } from '@/features/auth/components/AuthLayout'
import { GuestOnly, RequireSession } from '@/features/auth/components/SessionGate'
import AccountAccessPage from '@/features/auth/pages/AccountAccessPage'
import ForgotPasswordPage from '@/features/auth/pages/ForgotPasswordPage'
import LoginPage from '@/features/auth/pages/LoginPage'
import ProfilePage from '@/features/auth/pages/ProfilePage'
import RegisterPage from '@/features/auth/pages/RegisterPage'
import ResetPasswordPage from '@/features/auth/pages/ResetPasswordPage'
import VerifyEmailPage from '@/features/auth/pages/VerifyEmailPage'
import {
  PlatformLayout,
  VerifiedManagementGate,
  WorkspaceLayout,
} from '@/features/companies/components/CompanyLayouts'
import CompanyDetailPage from '@/features/companies/pages/CompanyDetailPage'
import CompanyListPage from '@/features/companies/pages/CompanyListPage'
import CreateCompanyPage from '@/features/companies/pages/CreateCompanyPage'
import EditCompanyPage from '@/features/companies/pages/EditCompanyPage'
import InvitationAcceptancePage from '@/features/companies/pages/InvitationAcceptancePage'
import WorkspaceInvitationsPage from '@/features/companies/pages/WorkspaceInvitationsPage'
import WorkspaceMemberPage from '@/features/companies/pages/WorkspaceMemberPage'
import WorkspaceTeamPage from '@/features/companies/pages/WorkspaceTeamPage'
import WorkspaceOverviewPage from '@/features/companies/pages/WorkspaceOverviewPage'
import { CustomerAccessGate } from '@/features/customers/components/CustomerAccessGate'
import CustomerAddressFormPage from '@/features/customers/pages/CustomerAddressFormPage'
import CustomerDetailPage from '@/features/customers/pages/CustomerDetailPage'
import CustomerFormPage from '@/features/customers/pages/CustomerFormPage'
import CustomerListPage from '@/features/customers/pages/CustomerListPage'
import HomePage from '@/features/public-portal/pages/HomePage'
import { PublicRequestLayout } from '@/features/service-requests/components/PublicRequestLayout'
import { RequestAccessGate } from '@/features/service-requests/components/RequestAccessGate'
import PublicRequestPage from '@/features/service-requests/pages/PublicRequestPage'
import RequestDetailPage from '@/features/service-requests/pages/RequestDetailPage'
import RequestFormPage from '@/features/service-requests/pages/RequestFormPage'
import RequestListPage from '@/features/service-requests/pages/RequestListPage'
import TrackingPage from '@/features/service-requests/pages/TrackingPage'
import { WorkOrderAccessGate } from '@/features/work-orders/components/WorkOrderAccessGate'
import WorkOrderDetailPage from '@/features/work-orders/pages/WorkOrderDetailPage'
import WorkOrderFormPage from '@/features/work-orders/pages/WorkOrderFormPage'
import WorkOrderListPage from '@/features/work-orders/pages/WorkOrderListPage'
import { TechnicianAccessGate } from '@/features/technicians/components/TechnicianAccessGate'
import TechnicianDetailPage from '@/features/technicians/pages/TechnicianDetailPage'
import TechnicianFormPage from '@/features/technicians/pages/TechnicianFormPage'
import TechnicianListPage from '@/features/technicians/pages/TechnicianListPage'
import { AppointmentAccessGate } from '@/features/scheduling/components/AppointmentAccessGate'
import CalendarPage from '@/features/scheduling/pages/CalendarPage'
import AppointmentFormPage from '@/features/scheduling/pages/AppointmentFormPage'
import AppointmentDetailPage from '@/features/scheduling/pages/AppointmentDetailPage'
import { ReportAccessGate } from '@/features/work-reports/components/ReportAccessGate'
import ReportListPage from '@/features/work-reports/pages/ReportListPage'
import ReportDetailPage from '@/features/work-reports/pages/ReportDetailPage'
import ReportFormPage from '@/features/work-reports/pages/ReportFormPage'
import PlatformDashboardPage from '@/features/dashboard/pages/PlatformDashboardPage'
import NotificationsPage from '@/features/notifications/pages/NotificationsPage'
import NotFoundPage from '@/shared/components/pages/NotFoundPage'

export const router = createBrowserRouter([
  {
    path: '/',
    element: <HomePage />,
  },
  {
    element: <PublicRequestLayout />,
    children: [
      { path: '/request/:companySlug', element: <PublicRequestPage /> },
      { path: '/track', element: <TrackingPage /> },
    ],
  },
  {
    element: <AuthLayout />,
    children: [
      {
        element: <GuestOnly />,
        children: [
          { path: '/login', element: <LoginPage /> },
          { path: '/register', element: <RegisterPage /> },
        ],
      },
    ],
  },
  {
    element: <AuthLayout variant="focused" />,
    children: [
      {
        element: <GuestOnly />,
        children: [
          { path: '/forgot-password', element: <ForgotPasswordPage /> },
          { path: '/reset-password', element: <ResetPasswordPage /> },
        ],
      },
      { path: '/invitations/accept', element: <InvitationAcceptancePage /> },
      {
        element: <RequireSession />,
        children: [
          { path: '/verify-email', element: <VerifyEmailPage /> },
          { path: '/app', element: <AccountAccessPage /> },
          { path: '/app/profile', element: <ProfilePage /> },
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
            element: <PlatformLayout />,
            children: [
              { index: true, element: <Navigate to="/platform/dashboard" replace /> },
              { path: 'dashboard', element: <PlatformDashboardPage /> },
              { path: 'companies', element: <CompanyListPage /> },
              { path: 'companies/new', element: <CreateCompanyPage /> },
              { path: 'companies/:companyId', element: <CompanyDetailPage /> },
              { path: 'companies/:companyId/edit', element: <EditCompanyPage /> },
            ],
          },
          {
            path: '/app/workspaces/:companyId',
            element: <WorkspaceLayout />,
            children: [
              { index: true, element: <WorkspaceOverviewPage /> },
              { path: 'notifications', element: <NotificationsPage /> },
              { path: 'invitations', element: <WorkspaceInvitationsPage /> },
              { path: 'members', element: <WorkspaceTeamPage /> },
              { path: 'members/:membershipId', element: <WorkspaceMemberPage /> },
              {
                element: <ReportAccessGate />,
                children: [
                  { path: 'work-reports', element: <ReportListPage /> },
                  { path: 'work-reports/:reportId', element: <ReportDetailPage /> },
                ],
              },
              {
                element: <ReportAccessGate writerOnly />,
                children: [
                  { path: 'work-reports/new', element: <ReportFormPage /> },
                  { path: 'work-reports/:reportId/edit', element: <ReportFormPage /> },
                ],
              },
              {
                element: <AppointmentAccessGate />,
                children: [
                  { path: 'calendar', element: <CalendarPage /> },
                  { path: 'calendar/:appointmentId', element: <AppointmentDetailPage /> },
                ],
              },
              {
                element: <AppointmentAccessGate managerOnly />,
                children: [
                  { path: 'calendar/new', element: <AppointmentFormPage /> },
                  { path: 'calendar/:appointmentId/reschedule', element: <AppointmentFormPage /> },
                ],
              },
              {
                element: <TechnicianAccessGate mode="directory" />,
                children: [{ path: 'technicians', element: <TechnicianListPage /> }],
              },
              {
                element: <TechnicianAccessGate mode="manage" />,
                children: [
                  { path: 'technicians/new', element: <TechnicianFormPage /> },
                  { path: 'technicians/:technicianId/edit', element: <TechnicianFormPage /> },
                ],
              },
              {
                element: <TechnicianAccessGate mode="own" />,
                children: [{ path: 'technicians/me', element: <TechnicianDetailPage own /> }],
              },
              {
                element: <TechnicianAccessGate mode="view" />,
                children: [
                  { path: 'technicians/:technicianId', element: <TechnicianDetailPage /> },
                ],
              },
              {
                element: <WorkOrderAccessGate />,
                children: [
                  { path: 'work-orders', element: <WorkOrderListPage /> },
                  { path: 'work-orders/:orderId', element: <WorkOrderDetailPage /> },
                  {
                    element: <WorkOrderAccessGate managerOnly />,
                    children: [
                      { path: 'work-orders/new', element: <WorkOrderFormPage /> },
                      { path: 'work-orders/:orderId/edit', element: <WorkOrderFormPage /> },
                    ],
                  },
                ],
              },
              {
                element: <RequestAccessGate />,
                children: [
                  { path: 'service-requests', element: <RequestListPage /> },
                  { path: 'service-requests/new', element: <RequestFormPage /> },
                  { path: 'service-requests/:requestId', element: <RequestDetailPage /> },
                  { path: 'service-requests/:requestId/edit', element: <RequestFormPage /> },
                ],
              },
              {
                element: <CustomerAccessGate />,
                children: [
                  { path: 'customers', element: <CustomerListPage /> },
                  { path: 'customers/new', element: <CustomerFormPage /> },
                  { path: 'customers/:customerId', element: <CustomerDetailPage /> },
                  { path: 'customers/:customerId/edit', element: <CustomerFormPage /> },
                  {
                    path: 'customers/:customerId/addresses/new',
                    element: <CustomerAddressFormPage />,
                  },
                  {
                    path: 'customers/:customerId/addresses/:addressId/edit',
                    element: <CustomerAddressFormPage />,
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
])
