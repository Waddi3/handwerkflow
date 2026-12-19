import { MailCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

import { credentialLinkParams } from '@/shared/lib/credentialLink'

import { AuthAlert, AuthButton, AuthHeading } from '@/features/auth/components/AuthControls'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { useAuthAction } from '@/features/auth/hooks/useAuthAction'

import { companyApi } from '../api/companyApi'
import { useCompanyCopy } from '../hooks/useCompanyCopy'
import { companyErrorMessage } from '../utils/companyErrors'
import {
  clearPendingInvitation,
  isInvitationToken,
  readPendingInvitation,
  rememberInvitation,
} from '../utils/pendingInvitation'
import { LoadingPanel } from '../components/CompanyUi'

export default function InvitationAcceptancePage() {
  const { search, hash } = useLocation()
  const token = credentialLinkParams(search, hash).get('token')
  return token === null ? <InvitationContent /> : <CaptureInvitation token={token} />
}

function CaptureInvitation({ token }: { token: string }) {
  const navigate = useNavigate()
  useEffect(() => {
    if (!isInvitationToken(token)) {
      clearPendingInvitation()
      void navigate('/invitations/accept', { replace: true })
      return
    }
    const saved = rememberInvitation(token)
    if (!saved) clearPendingInvitation()
    void navigate('/invitations/accept', {
      replace: true,
      state: saved ? null : { storageUnavailable: true },
    })
  }, [navigate, token])

  return <LoadingPanel />
}

function InvitationContent() {
  const copy = useCompanyCopy()
  const { session, refresh, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [token] = useState(readPendingInvitation)
  const { pending, failure, run } = useAuthAction()

  const state: unknown = location.state
  const storageUnavailable =
    typeof state === 'object' &&
    state !== null &&
    'storageUnavailable' in state &&
    state.storageUnavailable === true

  function leave() {
    clearPendingInvitation()
    void navigate(session.status === 'authenticated' ? '/app' : '/login', { replace: true })
  }

  function accept() {
    if (!token) return
    void run(async () => {
      const workspace = await companyApi.acceptInvitation(token)
      clearPendingInvitation()
      void navigate(`/app/workspaces/${encodeURIComponent(workspace.company.id)}`, {
        replace: true,
      })
    })
  }

  return (
    <section className="auth-page">
      <div className="auth-page-icon">
        <MailCheck aria-hidden="true" size={24} strokeWidth={1.75} />
      </div>
      <AuthHeading title={copy.invitationTitle} description={copy.invitationDescription} />
      {!token ? (
        <AuthAlert>
          {storageUnavailable ? copy.invitationStorageError : copy.invitationInvalid}
        </AuthAlert>
      ) : (
        <>
          {failure && (
            <AuthAlert>
              {failure.status === 404 ? copy.invitationInvalid : companyErrorMessage(failure, copy)}
            </AuthAlert>
          )}
          {session.status === 'loading' && <LoadingPanel />}
          {session.status === 'unavailable' && (
            <>
              <AuthAlert>{copy.unavailable}</AuthAlert>
              <AuthButton
                type="button"
                pending={pending}
                onClick={() => {
                  void run(refresh)
                }}
              >
                {copy.retry}
              </AuthButton>
            </>
          )}
          {session.status === 'guest' && (
            <>
              <Link className="auth-button auth-button--primary" to="/login">
                {copy.login}
              </Link>
              <Link className="auth-button auth-button--secondary" to="/register">
                {copy.register}
              </Link>
            </>
          )}
          {session.status === 'authenticated' && (
            <>
              <div className="auth-account-card">
                <p>{copy.invitationReady}</p>
                <strong>{session.user.email}</strong>
              </div>
              {session.user.email_verified ? (
                <AuthButton type="button" pending={pending} onClick={accept}>
                  {copy.acceptInvitation}
                </AuthButton>
              ) : (
                <>
                  <AuthAlert tone="info">{copy.invitationVerify}</AuthAlert>
                  <Link className="auth-button auth-button--primary" to="/verify-email">
                    {copy.verifyEmail}
                  </Link>
                </>
              )}
              <AuthButton
                type="button"
                variant="secondary"
                pending={pending}
                onClick={() => {
                  void run(logout)
                }}
              >
                {copy.switchAccount}
              </AuthButton>
            </>
          )}
        </>
      )}
      <button className="auth-text-button" type="button" disabled={pending} onClick={leave}>
        {copy.leaveInvitation}
      </button>
    </section>
  )
}
