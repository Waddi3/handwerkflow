import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'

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
import { authErrorMessage, authFieldError, readField, validateNewPassword } from '../utils/authForm'

export default function RegisterPage() {
  const copy = useAuthCopy()
  const { register } = useAuth()
  const { pending, failure, run, showValidationErrors } = useAuthAction()
  const navigate = useNavigate()

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)

    const input = {
      first_name: readField(form, 'first_name').trim(),
      last_name: readField(form, 'last_name').trim(),
      email: readField(form, 'email').trim(),
      password: readField(form, 'password'),
      password_confirmation: readField(form, 'password_confirmation'),
    }

    const errors = validateNewPassword(input.password, input.password_confirmation, copy)

    if (!input.first_name) errors.first_name = [copy.invalidName]
    if (!input.last_name) errors.last_name = [copy.invalidName]

    if (Object.keys(errors).length > 0) {
      showValidationErrors(errors)
      return
    }

    void run(async () => {
      const user = await register(input)
      navigate(user.email_verified ? '/app' : '/verify-email', { replace: true })
    })
  }

  return (
    <section className="auth-page">
      <AuthHeading title={copy.registerTitle} description={copy.registerDescription} />
      {failure && <AuthAlert>{authErrorMessage(failure, copy)}</AuthAlert>}

      <GoogleAction registration />

      <form className="auth-form" onSubmit={handleSubmit}>
        <fieldset disabled={pending}>
          <div className="auth-field-row">
            <AuthField
              label={copy.firstName}
              name="first_name"
              autoComplete="given-name"
              maxLength={100}
              required
              error={authFieldError(failure, 'first_name', copy)}
            />
            <AuthField
              label={copy.lastName}
              name="last_name"
              autoComplete="family-name"
              maxLength={100}
              required
              error={authFieldError(failure, 'last_name', copy)}
            />
          </div>
          <AuthField
            label={copy.email}
            name="email"
            type="email"
            autoComplete="email"
            maxLength={255}
            required
            error={authFieldError(failure, 'email', copy)}
          />
          <PasswordField
            label={copy.password}
            name="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={72}
            required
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
            {copy.register}
          </AuthButton>
        </fieldset>
      </form>

      <p className="auth-switch">
        {copy.hasAccount} <Link to="/login">{copy.login}</Link>
      </p>
    </section>
  )
}
