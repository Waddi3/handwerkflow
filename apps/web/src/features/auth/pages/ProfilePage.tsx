import { ExternalLink, ShieldCheck } from 'lucide-react'
import type { FormEvent } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router'

import { authApi } from '../api/authApi'
import { AuthAlert, AuthButton, AuthHeading, PasswordField } from '../components/AuthControls'
import { useAuth } from '../hooks/useAuth'
import { useAuthAction } from '../hooks/useAuthAction'
import { useAuthCopy } from '../hooks/useAuthCopy'
import { authErrorMessage, googleErrorMessage, readField } from '../utils/authForm'
import { googleAuthorizationUrl } from '../utils/googleAuthorizationUrl'

export default function ProfilePage() {
  const copy = useAuthCopy()
  const { session } = useAuth()
  const { pending, failure, run } = useAuthAction()
  const [searchParams] = useSearchParams()

  if (session.status !== 'authenticated') return null
  if (!session.user.email_verified) return <Navigate to="/verify-email" replace />

  const { user } = session
  const oauth = searchParams.get('oauth')
  const oauthError = googleErrorMessage(oauth, copy)
  const passwordError = failure?.fieldErrors.password?.length
    ? copy.googleLinkPasswordError
    : undefined

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const form = event.currentTarget
    const password = readField(new FormData(form), 'password')
    form.reset()

    void run(async () => {
      const data = await authApi.startGoogleLink({ password })

      window.location.assign(googleAuthorizationUrl(data.redirect_url))
    })
  }

  return (
    <section className="auth-page">
      <div className="auth-page-icon">
        <ShieldCheck aria-hidden="true" size={24} strokeWidth={1.75} />
      </div>
      <AuthHeading title={copy.profileTitle} description={copy.profileDescription} />

      <div className="auth-account-card">
        <strong>{user.full_name}</strong>
        <p>{user.email}</p>
      </div>

      {user.google_linked ? (
        <AuthAlert tone="success">
          <strong>{copy.googleLinked}</strong>
          <p>{copy.googleLinkedDescription}</p>
        </AuthAlert>
      ) : (
        <>
          {oauth === 'linked' && <AuthAlert>{copy.googleLinkUnconfirmed}</AuthAlert>}
          {oauthError && !failure && <AuthAlert>{oauthError}</AuthAlert>}
          {failure && <AuthAlert>{passwordError || authErrorMessage(failure, copy)}</AuthAlert>}
          {user.has_password ? (
            <>
              <p className="auth-hint">{copy.googleLinkDescription}</p>
              <form className="auth-form" onSubmit={handleSubmit}>
                <fieldset disabled={pending}>
                  <PasswordField
                    label={copy.googleLinkPassword}
                    name="password"
                    autoComplete="current-password"
                    maxLength={72}
                    error={passwordError}
                    required
                  />
                  <AuthButton type="submit" pending={pending}>
                    {copy.googleLink}
                    <ExternalLink aria-hidden="true" size={16} strokeWidth={1.75} />
                  </AuthButton>
                </fieldset>
              </form>
            </>
          ) : (
            <AuthAlert tone="info">{copy.googleLinkUnavailable}</AuthAlert>
          )}
        </>
      )}

      <p className="auth-switch">
        <Link to="/app">{copy.backToAccount}</Link>
      </p>
    </section>
  )
}
