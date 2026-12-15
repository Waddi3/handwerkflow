import {
  CircleAlert,
  CircleCheck,
  ExternalLink,
  Eye,
  EyeOff,
  Info,
  LoaderCircle,
} from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import type { ComponentPropsWithoutRef, ReactNode } from 'react'

import { brand } from '@/shared/config/brand'

import { useAuthCopy } from '../hooks/useAuthCopy'

type AuthFieldProps = Omit<ComponentPropsWithoutRef<'input'>, 'id' | 'className'> & {
  label: string
  error?: string | undefined
  hint?: string
  trailing?: ReactNode
}

export function AuthHeading({ title, description }: { title: string; description?: string }) {
  useEffect(() => {
    const previous = document.title
    document.title = `${title} – ${brand.name}`
    return () => {
      document.title = previous
    }
  }, [title])

  return (
    <div className="auth-heading">
      <h1>{title}</h1>
      {description && <p>{description}</p>}
    </div>
  )
}

export function AuthField({ label, error, hint, trailing, ...input }: AuthFieldProps) {
  const id = useId()
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const descriptions = [hint ? hintId : '', error ? errorId : ''].filter(Boolean).join(' ')

  return (
    <div className="auth-field">
      <label htmlFor={id}>{label}</label>
      <div className={trailing ? 'auth-input-wrap has-trailing' : 'auth-input-wrap'}>
        <input
          {...input}
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={descriptions || undefined}
        />
        {trailing && <div className="auth-input-trailing">{trailing}</div>}
      </div>
      {hint && (
        <p className="auth-hint" id={hintId}>
          {hint}
        </p>
      )}
      {error && (
        <p className="auth-field-error" id={errorId}>
          {error}
        </p>
      )}
    </div>
  )
}

export function PasswordField(props: Omit<AuthFieldProps, 'type' | 'trailing'>) {
  const [visible, setVisible] = useState(false)
  const copy = useAuthCopy()
  const Icon = visible ? EyeOff : Eye

  return (
    <AuthField
      {...props}
      type={visible ? 'text' : 'password'}
      trailing={
        <button
          className="password-toggle"
          type="button"
          aria-label={visible ? copy.hidePassword : copy.showPassword}
          aria-pressed={visible}
          onClick={() => setVisible((previous) => !previous)}
        >
          <Icon aria-hidden="true" size={20} strokeWidth={1.75} />
        </button>
      }
    />
  )
}

export function AuthButton({
  children,
  pending = false,
  variant = 'primary',
  disabled,
  ...props
}: Omit<ComponentPropsWithoutRef<'button'>, 'className'> & {
  pending?: boolean
  variant?: 'primary' | 'secondary'
}) {
  const copy = useAuthCopy()

  return (
    <button
      {...props}
      className={`auth-button auth-button--${variant}`}
      disabled={disabled || pending}
      aria-busy={pending}
    >
      {pending ? (
        <>
          <LoaderCircle className="auth-spinner" aria-hidden="true" size={18} />
          {copy.busy}
        </>
      ) : (
        children
      )}
    </button>
  )
}

export function AuthAlert({
  children,
  tone = 'error',
}: {
  children: ReactNode
  tone?: 'error' | 'success' | 'info'
}) {
  const Icon = tone === 'error' ? CircleAlert : tone === 'success' ? CircleCheck : Info

  return (
    <div className={`auth-alert auth-alert--${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <Icon aria-hidden="true" size={20} strokeWidth={1.75} />
      <div>{children}</div>
    </div>
  )
}

export function GoogleAction({ registration = false }: { registration?: boolean }) {
  const copy = useAuthCopy()

  return (
    <>
      <a
        className="auth-button auth-button--secondary auth-google-button"
        href="/auth/google/redirect"
      >
        {registration ? copy.registerGoogle : copy.loginGoogle}
        <ExternalLink size={16} aria-hidden="true" strokeWidth={1.75} />
      </a>
      <div className="auth-divider">
        <span>{copy.emailAlternative}</span>
      </div>
    </>
  )
}
