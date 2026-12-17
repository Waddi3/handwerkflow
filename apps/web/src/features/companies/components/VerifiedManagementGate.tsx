import { Navigate, Outlet } from 'react-router'
import { useAuth } from '@/features/auth/hooks/useAuth'

export function VerifiedManagementGate() {
  const { session } = useAuth()
  if (session.status !== 'authenticated') return null
  return session.user.email_verified ? <Outlet /> : <Navigate to="/verify-email" replace />
}
