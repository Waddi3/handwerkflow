import { MailCheck } from 'lucide-react'
import { useState } from 'react'
import { Navigate } from 'react-router'

import { authApi } from '../api/authApi'
import { AuthAlert, AuthButton, AuthHeading } from '../components/AuthControls'
import { useAuth } from '../hooks/useAuth'
import { useAuthAction } from '../hooks/useAuthAction'
import { useAuthCopy } from '../hooks/useAuthCopy'
import { authErrorMessage } from '../utils/authForm'

export default function VerifyEmailPage() {
  const copy = useAuthCopy()
  const { session, refresh, logout } = useAuth()
  const { pending, failure, run } = useAuthAction()
  const [notice, setNotice] = useState<'sent' | 'checked' | null>(null)

  if (session.status !== 'authenticated') return null

  if (session.user.email_verified) return <Navigate to="/app" replace />

  return (
    <section className="auth-page">
      <div className="auth-page-icon">
        <MailCheck aria-hidden="true" size={24} strokeWidth={1.75} />
      </div>
      <AuthHeading title={copy.verifyTitle} description={copy.verifyDescription} />
      <p className="auth-account-email">{session.user.email}</p>

      {failure && <AuthAlert>{authErrorMessage(failure, copy)}</AuthAlert>}
      {notice === 'sent' && !failure && (
        <AuthAlert tone="success">{copy.verificationSent}</AuthAlert>
      )}
      {notice === 'checked' && !failure && (
        <AuthAlert tone="info">{copy.verificationPending}</AuthAlert>
      )}

      <AuthButton
        type="button"
        disabled={pending}
        onClick={() => {
          setNotice(null)
          void run(refresh).then((success) => {
            if (success) setNotice('checked')
          })
        }}
      >
        {copy.checkVerification}
      </AuthButton>

      <AuthButton
        type="button"
        variant="secondary"
        disabled={pending}
        onClick={() => {
          setNotice(null)
          void run(authApi.resendVerification).then((success) => {
            if (success) setNotice('sent')
          })
        }}
      >
        {copy.resendVerification}
      </AuthButton>

      <button
        className="auth-text-button"
        type="button"
        disabled={pending}
        onClick={() => {
          void run(logout)
        }}
      >
        {copy.logout}
      </button>
    </section>
  )
}
