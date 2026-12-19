import { KeyRound } from 'lucide-react'
import type { FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

import { credentialLinkParams } from '@/shared/lib/credentialLink'

import { authApi } from '../api/authApi'
import {
  AuthAlert,
  AuthButton,
  AuthField,
  AuthHeading,
  PasswordField,
} from '../components/AuthControls'
import { useAuthAction } from '../hooks/useAuthAction'
import { useAuthCopy } from '../hooks/useAuthCopy'
import { authErrorMessage, authFieldError, readField, validateNewPassword } from '../utils/authForm'

export default function ResetPasswordPage() {
  const copy = useAuthCopy()
  const { pending, failure, run, showValidationErrors } = useAuthAction()
  const navigate = useNavigate()
  const { search, hash } = useLocation()
  const params = credentialLinkParams(search, hash)
  const token = params.get('token') || ''
  const email = params.get('email') || ''

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const password = readField(form, 'password')
    const confirmation = readField(form, 'password_confirmation')
    const errors = validateNewPassword(password, confirmation, copy)

    if (Object.keys(errors).length > 0) {
      showValidationErrors(errors)
      return
    }

    void run(async () => {
      await authApi.resetPassword({
        email,
        token,
        password,
        password_confirmation: confirmation,
      })
      navigate('/login?reset=success', { replace: true })
    })
  }

  const invalidServerToken = failure?.status === 422 && Boolean(failure.fieldErrors.email)

  return (
    <section className="auth-page">
      <div className="auth-page-icon">
        <KeyRound aria-hidden="true" size={24} strokeWidth={1.75} />
      </div>
      <AuthHeading title={copy.resetTitle} description={copy.resetDescription} />

      {!token || !email || invalidServerToken ? (
        <>
          <AuthAlert>{copy.resetInvalid}</AuthAlert>
          <Link className="auth-button auth-button--primary" to="/forgot-password">
            {copy.requestNewLink}
          </Link>
        </>
      ) : (
        <>
          {failure && <AuthAlert>{authErrorMessage(failure, copy)}</AuthAlert>}
          <form className="auth-form" onSubmit={handleSubmit}>
            <fieldset disabled={pending}>
              <AuthField
                label={copy.email}
                type="email"
                value={email}
                readOnly
                autoComplete="email"
              />
              <PasswordField
                label={copy.password}
                name="password"
                autoComplete="new-password"
                required
                minLength={12}
                maxLength={72}
                hint={copy.passwordHint}
                error={authFieldError(failure, 'password', copy)}
              />
              <PasswordField
                label={copy.confirmPassword}
                name="password_confirmation"
                autoComplete="new-password"
                required
                maxLength={72}
                error={authFieldError(failure, 'password_confirmation', copy)}
              />
              <AuthButton type="submit" pending={pending}>
                {copy.resetPassword}
              </AuthButton>
            </fieldset>
          </form>
        </>
      )}

      <p className="auth-switch">
        <Link to="/login">{copy.backToLogin}</Link>
      </p>
    </section>
  )
}
