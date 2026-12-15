import { Mail } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router'

import { authApi } from '../api/authApi'
import { AuthAlert, AuthButton, AuthField, AuthHeading } from '../components/AuthControls'
import { useAuthAction } from '../hooks/useAuthAction'
import { useAuthCopy } from '../hooks/useAuthCopy'
import { authErrorMessage, authFieldError, readField } from '../utils/authForm'

export default function ForgotPasswordPage() {
  const copy = useAuthCopy()
  const { pending, failure, run } = useAuthAction()
  const [sent, setSent] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const email = readField(form, 'email').trim()

    setSent(await run(() => authApi.forgotPassword({ email })))
  }

  return (
    <section className="auth-page">
      <div className="auth-page-icon">
        <Mail aria-hidden="true" size={24} strokeWidth={1.75} />
      </div>
      <AuthHeading title={copy.forgotTitle} description={copy.forgotDescription} />

      {sent && <AuthAlert tone="success">{copy.forgotSuccess}</AuthAlert>}
      {failure && <AuthAlert>{authErrorMessage(failure, copy)}</AuthAlert>}

      <form className="auth-form" onSubmit={handleSubmit}>
        <fieldset disabled={pending}>
          <AuthField
            label={copy.email}
            name="email"
            type="email"
            autoComplete="email"
            maxLength={255}
            required
            error={authFieldError(failure, 'email', copy)}
          />
          <AuthButton type="submit" pending={pending}>
            {copy.sendResetLink}
          </AuthButton>
        </fieldset>
      </form>

      <p className="auth-switch">
        <Link to="/login">{copy.backToLogin}</Link>
      </p>
    </section>
  )
}
