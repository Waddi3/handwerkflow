import { Building2, CircleCheck, LogOut } from 'lucide-react'
import { Link, Navigate } from 'react-router'

import { AuthAlert, AuthButton, AuthHeading } from '../components/AuthControls'
import { useAuth } from '../hooks/useAuth'
import { useAuthAction } from '../hooks/useAuthAction'
import { useAuthCopy } from '../hooks/useAuthCopy'
import { authErrorMessage } from '../utils/authForm'

export default function AccountAccessPage() {
  const copy = useAuthCopy()
  const { session, logout } = useAuth()
  const { pending, failure, run } = useAuthAction()

  if (session.status !== 'authenticated') return null

  if (!session.user.email_verified) return <Navigate to="/verify-email" replace />

  return (
    <section className="auth-page">
      <AuthHeading title={copy.accountTitle} description={copy.accountDescription} />
      <div className="auth-account-card">
        <strong>{session.user.full_name}</strong>
        <p>{session.user.email}</p>
        <span className="auth-verified">
          <CircleCheck aria-hidden="true" size={16} />
          {copy.verified}
        </span>
      </div>
      <Link to="/app/profile" className="auth-button auth-button--secondary">
        {copy.profileTitle}
      </Link>
      <div className="auth-workspace-status">
        <Building2 aria-hidden="true" size={24} strokeWidth={1.75} />
        <div>
          <h2>{copy.workspaceTitle}</h2>
          <p>{copy.workspacePending}</p>
        </div>
      </div>
      {failure && <AuthAlert>{authErrorMessage(failure, copy)}</AuthAlert>}
      <AuthButton
        type="button"
        variant="secondary"
        pending={pending}
        onClick={() => {
          void run(logout)
        }}
      >
        <LogOut aria-hidden="true" size={18} strokeWidth={1.75} />
        {copy.logout}
      </AuthButton>
    </section>
  )
}
