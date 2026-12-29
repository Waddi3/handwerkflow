import { sandbox } from '@/features/demo/visit'
import { LoaderCircle } from 'lucide-react'
import { Navigate, Outlet } from 'react-router'

import { useAuth } from '../hooks/useAuth'
import { useAuthAction } from '../hooks/useAuthAction'
import { useAuthCopy } from '../hooks/useAuthCopy'

import { AuthButton, AuthHeading } from './AuthControls'

function SessionStatus() {
  const { session, refresh } = useAuth()
  const { pending, run } = useAuthAction()
  const copy = useAuthCopy()

  if (session.status === 'loading') {
    return (
      <p className="auth-session-loading" role="status">
        <LoaderCircle className="auth-spinner" aria-hidden="true" size={20} />
        {copy.loading}
      </p>
    )
  }

  return (
    <section className="auth-page">
      <AuthHeading title={copy.unavailableTitle} description={copy.unavailableDescription} />
      <AuthButton
        type="button"
        pending={pending}
        onClick={() => {
          void run(refresh)
        }}
      >
        {copy.retry}
      </AuthButton>
    </section>
  )
}

export function GuestOnly() {
  const { session } = useAuth()

  if (session.status === 'loading' || session.status === 'unavailable') {
    return <SessionStatus />
  }

  if (session.status === 'authenticated') {
    return <Navigate to={session.user.email_verified ? '/app' : '/verify-email'} replace />
  }

  return <Outlet />
}

export function RequireSession() {
  const { session } = useAuth()

  if (session.status === 'loading' || session.status === 'unavailable') {
    return <SessionStatus />
  }

  if (session.status === 'guest') {
    return <Navigate to={sandbox ? '/' : '/login'} replace />
  }

  return <Outlet />
}
