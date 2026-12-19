import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate } from 'react-router'

import {
  AuthAlert,
  AuthButton,
  AuthField,
  AuthHeading,
} from '@/features/auth/components/AuthControls'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { useAuthAction } from '@/features/auth/hooks/useAuthAction'
import { useAuthCopy } from '@/features/auth/hooks/useAuthCopy'
import type { AuthUser } from '@/features/auth/types/auth'
import { authErrorMessage, readField } from '@/features/auth/utils/authForm'
import { usePreferences } from '@/shared/hooks/usePreferences'

import { settingsApi } from '../api/settingsApi'
import { useSettingsCopy } from '../hooks/useSettingsCopy'

export default function PersonalSettingsPage() {
  const { session } = useAuth()
  if (session.status !== 'authenticated') return null
  if (!session.user.email_verified) return <Navigate to="/verify-email" replace />
  return <PersonalSettings key={session.user.id} user={session.user} />
}

function PersonalSettings({ user }: { user: AuthUser }) {
  const copy = useSettingsCopy()
  const auth = useAuthCopy()
  return (
    <section className="auth-page settings-personal">
      <AuthHeading title={copy.personalTitle} description={copy.personalDescription} />
      <ProfileForm user={user} />
      <PreferencesForm user={user} />
      <div className="settings-links">
        <Link className="auth-button auth-button--secondary" to="/app/profile">
          {auth.profileTitle}
        </Link>
        <Link to="/app">{auth.backToAccount}</Link>
      </div>
    </section>
  )
}

function ProfileForm({ user }: { user: AuthUser }) {
  const copy = useSettingsCopy()
  const auth = useAuthCopy()
  const { refresh } = useAuth()
  const { pending, failure, run } = useAuthAction()
  const [saved, setSaved] = useState(false)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setSaved(false)
    void run(async () => {
      await settingsApi.updateProfile({
        first_name: readField(form, 'first_name').trim(),
        last_name: readField(form, 'last_name').trim(),
      })
      await refresh()
      setSaved(true)
    })
  }

  return (
    <section className="management-surface settings-card">
      <h2>{copy.personalProfile}</h2>
      <form className="management-form" onSubmit={submit}>
        <fieldset disabled={pending}>
          <AuthField
            key={`first:${user.first_name}`}
            label={auth.firstName}
            name="first_name"
            autoComplete="given-name"
            maxLength={100}
            defaultValue={user.first_name}
            required
            error={failure?.fieldErrors.first_name?.length ? auth.invalidName : undefined}
          />
          <AuthField
            key={`last:${user.last_name}`}
            label={auth.lastName}
            name="last_name"
            autoComplete="family-name"
            maxLength={100}
            defaultValue={user.last_name}
            error={failure?.fieldErrors.last_name?.length ? auth.invalidName : undefined}
          />
          <AuthField
            label={auth.email}
            name="email"
            type="email"
            value={user.email}
            readOnly
            hint={copy.accountEmailHint}
          />
          {failure && <AuthAlert>{authErrorMessage(failure, auth)}</AuthAlert>}
          {saved && <AuthAlert tone="success">{copy.saved}</AuthAlert>}
          <AuthButton type="submit" pending={pending}>
            {copy.saveProfile}
          </AuthButton>
        </fieldset>
      </form>
    </section>
  )
}

function PreferencesForm({ user }: { user: AuthUser }) {
  const copy = useSettingsCopy()
  const auth = useAuthCopy()
  const { refresh } = useAuth()
  const { locale, theme, setLocale, setTheme } = usePreferences()
  const { pending, failure, run } = useAuthAction()
  const [saved, setSaved] = useState(false)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const selectedLocale = readField(form, 'locale')
    const selectedTheme = readField(form, 'theme')
    if (
      (selectedLocale !== 'de' && selectedLocale !== 'en') ||
      (selectedTheme !== 'light' && selectedTheme !== 'dark' && selectedTheme !== 'system')
    )
      return
    setSaved(false)
    void run(async () => {
      await settingsApi.updatePreferences({ locale: selectedLocale, theme: selectedTheme })
      setLocale(selectedLocale)
      setTheme(selectedTheme)
      await refresh()
      setSaved(true)
    })
  }

  return (
    <section className="management-surface settings-card">
      <h2>{copy.preferences}</h2>
      <p className="auth-hint">{copy.preferencesHint}</p>
      <form className="management-form" onSubmit={submit}>
        <fieldset disabled={pending}>
          <label className="auth-field settings-select">
            <span>{auth.language}</span>
            <select
              name="locale"
              key={`locale:${user.preferences?.locale ?? locale}`}
              defaultValue={user.preferences?.locale ?? locale}
            >
              <option value="de">Deutsch</option>
              <option value="en">English</option>
            </select>
          </label>
          <label className="auth-field settings-select">
            <span>{auth.appearance}</span>
            <select
              name="theme"
              key={`theme:${user.preferences?.theme ?? theme}`}
              defaultValue={user.preferences?.theme ?? theme}
            >
              <option value="system">{auth.system}</option>
              <option value="light">{auth.light}</option>
              <option value="dark">{auth.dark}</option>
            </select>
          </label>
          {failure && <AuthAlert>{authErrorMessage(failure, auth)}</AuthAlert>}
          {saved && <AuthAlert tone="success">{copy.saved}</AuthAlert>}
          <AuthButton type="submit" pending={pending}>
            {copy.savePreferences}
          </AuthButton>
        </fieldset>
      </form>
    </section>
  )
}
