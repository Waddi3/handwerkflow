import { createBrowserRouter } from 'react-router'

import { AuthLayout } from '@/features/auth/components/AuthLayout'
import { GuestOnly, RequireSession } from '@/features/auth/components/SessionGate'
import AccountAccessPage from '@/features/auth/pages/AccountAccessPage'
import ForgotPasswordPage from '@/features/auth/pages/ForgotPasswordPage'
import LoginPage from '@/features/auth/pages/LoginPage'
import ProfilePage from '@/features/auth/pages/ProfilePage'
import RegisterPage from '@/features/auth/pages/RegisterPage'
import ResetPasswordPage from '@/features/auth/pages/ResetPasswordPage'
import VerifyEmailPage from '@/features/auth/pages/VerifyEmailPage'
import HomePage from '@/features/public-portal/pages/HomePage'
import NotFoundPage from '@/shared/components/pages/NotFoundPage'

export const router = createBrowserRouter([
  {
    path: '/',
    element: <HomePage />,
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
    path: '*',
    element: <NotFoundPage />,
  },
])
