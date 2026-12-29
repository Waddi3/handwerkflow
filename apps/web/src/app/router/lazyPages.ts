import { lazy } from 'react'

export const DemoPage = lazy(() => import('@/features/demo/DemoPage'))
export const AccountAccessPage = lazy(() => import('@/features/auth/pages/AccountAccessPage'))
export const ForgotPasswordPage = lazy(() => import('@/features/auth/pages/ForgotPasswordPage'))
export const LoginPage = lazy(() => import('@/features/auth/pages/LoginPage'))
export const ProfilePage = lazy(() => import('@/features/auth/pages/ProfilePage'))
export const PersonalSettingsPage = lazy(
  () => import('@/features/settings/pages/PersonalSettingsPage'),
)
export const CompanySettingsPage = lazy(
  () => import('@/features/settings/pages/CompanySettingsPage'),
)
export const RegisterPage = lazy(() => import('@/features/auth/pages/RegisterPage'))
export const ResetPasswordPage = lazy(() => import('@/features/auth/pages/ResetPasswordPage'))
export const VerifyEmailPage = lazy(() => import('@/features/auth/pages/VerifyEmailPage'))
export const CompanyDetailPage = lazy(() => import('@/features/companies/pages/CompanyDetailPage'))
export const CompanyListPage = lazy(() => import('@/features/companies/pages/CompanyListPage'))
export const CreateCompanyPage = lazy(() => import('@/features/companies/pages/CreateCompanyPage'))
export const EditCompanyPage = lazy(() => import('@/features/companies/pages/EditCompanyPage'))
export const InvitationAcceptancePage = lazy(
  () => import('@/features/companies/pages/InvitationAcceptancePage'),
)
export const WorkspaceInvitationsPage = lazy(
  () => import('@/features/companies/pages/WorkspaceInvitationsPage'),
)
export const WorkspaceMemberPage = lazy(
  () => import('@/features/companies/pages/WorkspaceMemberPage'),
)
export const WorkspaceTeamPage = lazy(() => import('@/features/companies/pages/WorkspaceTeamPage'))
export const WorkspaceOverviewPage = lazy(
  () => import('@/features/companies/pages/WorkspaceOverviewPage'),
)
export const CustomerAddressFormPage = lazy(
  () => import('@/features/customers/pages/CustomerAddressFormPage'),
)
export const CustomerDetailPage = lazy(
  () => import('@/features/customers/pages/CustomerDetailPage'),
)
export const CustomerFormPage = lazy(() => import('@/features/customers/pages/CustomerFormPage'))
export const CustomerListPage = lazy(() => import('@/features/customers/pages/CustomerListPage'))
export const PublicRequestPage = lazy(
  () => import('@/features/service-requests/pages/PublicRequestPage'),
)
export const RequestDetailPage = lazy(
  () => import('@/features/service-requests/pages/RequestDetailPage'),
)
export const RequestFormPage = lazy(
  () => import('@/features/service-requests/pages/RequestFormPage'),
)
export const RequestListPage = lazy(
  () => import('@/features/service-requests/pages/RequestListPage'),
)
export const TrackingPage = lazy(() => import('@/features/service-requests/pages/TrackingPage'))
export const WorkOrderDetailPage = lazy(
  () => import('@/features/work-orders/pages/WorkOrderDetailPage'),
)
export const WorkOrderFormPage = lazy(
  () => import('@/features/work-orders/pages/WorkOrderFormPage'),
)
export const WorkOrderListPage = lazy(
  () => import('@/features/work-orders/pages/WorkOrderListPage'),
)
export const TechnicianDetailPage = lazy(
  () => import('@/features/technicians/pages/TechnicianDetailPage'),
)
export const TechnicianFormPage = lazy(
  () => import('@/features/technicians/pages/TechnicianFormPage'),
)
export const TechnicianListPage = lazy(
  () => import('@/features/technicians/pages/TechnicianListPage'),
)
export const CalendarPage = lazy(() => import('@/features/scheduling/pages/CalendarPage'))
export const AppointmentFormPage = lazy(
  () => import('@/features/scheduling/pages/AppointmentFormPage'),
)
export const AppointmentDetailPage = lazy(
  () => import('@/features/scheduling/pages/AppointmentDetailPage'),
)
export const ReportListPage = lazy(() => import('@/features/work-reports/pages/ReportListPage'))
export const ReportDetailPage = lazy(() => import('@/features/work-reports/pages/ReportDetailPage'))
export const ReportFormPage = lazy(() => import('@/features/work-reports/pages/ReportFormPage'))
export const PlatformDashboardPage = lazy(
  () => import('@/features/dashboard/pages/PlatformDashboardPage'),
)
export const NotificationsPage = lazy(
  () => import('@/features/notifications/pages/NotificationsPage'),
)
export const AuthLayout = lazy(() =>
  import('@/features/auth/components/AuthLayout').then((module) => ({
    default: module.AuthLayout,
  })),
)
export const PublicRequestLayout = lazy(() =>
  import('@/features/service-requests/components/PublicRequestLayout').then((module) => ({
    default: module.PublicRequestLayout,
  })),
)
export const PlatformLayout = lazy(() =>
  import('@/features/companies/components/CompanyLayouts').then((module) => ({
    default: module.PlatformLayout,
  })),
)
export const WorkspaceLayout = lazy(() =>
  import('@/features/companies/components/CompanyLayouts').then((module) => ({
    default: module.WorkspaceLayout,
  })),
)

export const FullDemo = lazy(() => import('@/features/demo/FullDemo'))
