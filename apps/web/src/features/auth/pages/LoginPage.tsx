import type { FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'

import {
  AuthAlert,
  AuthButton,
  AuthField,
  AuthHeading,
  GoogleAction,
  PasswordField,
} from '../components/AuthControls'
import { useAuth } from '../hooks/useAuth'
import { useAuthAction } from '../hooks/useAuthAction'
import { useAuthCopy } from '../hooks/useAuthCopy'
import { authErrorMessage, googleErrorMessage, readField } from '../utils/authForm'

export default function LoginPage() {
  const copy = useAuthCopy()
  const { login } = useAuth()
  const { pending, failure, run } = useAuthAction()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const oauthError = googleErrorMessage(searchParams.get('oauth'), copy)
  const resetSuccessful = searchParams.get('reset') === 'success'

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)

    void run(async () => {
      const user = await login({
        email: readField(form, 'email').trim(),
        password: readField(form, 'password'),
      })

      navigate(user.email_verified ? '/app' : '/verify-email', { replace: true })
    })
  }

  return (
    <section className="auth-page">
      <AuthHeading title={copy.loginTitle} description={copy.loginDescription} />

      {resetSuccessful && <AuthAlert tone="success">{copy.resetSuccess}</AuthAlert>}
      {oauthError && !failure && <AuthAlert>{oauthError}</AuthAlert>}
      {failure && (
        <AuthAlert>
          {failure.status === 422 ? copy.loginError : authErrorMessage(failure, copy)}
        </AuthAlert>
      )}

      <GoogleAction />

      <form className="auth-form" onSubmit={handleSubmit}>
        <fieldset disabled={pending}>
          <AuthField
            label={copy.email}
            name="email"
            type="email"
            autoComplete="email"
            maxLength={255}
            required
          />
          <PasswordField
            label={copy.password}
            name="password"
            autoComplete="current-password"
            maxLength={72}
            required
          />
          <div className="auth-forgot-link">
            <Link to="/forgot-password">{copy.forgotLink}</Link>
          </div>
          <AuthButton type="submit" pending={pending}>
            {copy.login}
          </AuthButton>
        </fieldset>
      </form>

      <p className="auth-switch">
        {copy.noAccount} <Link to="/register">{copy.createAccount}</Link>
      </p>
    </section>
  )
}
