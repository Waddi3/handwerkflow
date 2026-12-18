import { CircleCheck, LogOut, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate } from 'react-router'

import { WorkspacePicker } from '@/features/companies/components/WorkspacePicker'
import { useCompanyCopy } from '@/features/companies/hooks/useCompanyCopy'
import { useSettingsCopy } from '@/features/settings/hooks/useSettingsCopy'
import { readPendingInvitation } from '@/features/companies/utils/pendingInvitation'

import { AuthAlert, AuthButton, AuthHeading } from '../components/AuthControls'
import { useAuth } from '../hooks/useAuth'
import { useAuthAction } from '../hooks/useAuthAction'
import { useAuthCopy } from '../hooks/useAuthCopy'
import { authErrorMessage } from '../utils/authForm'

export default function AccountAccessPage() {
  const copy = useAuthCopy()
  const companyCopy = useCompanyCopy()
  const settingsCopy = useSettingsCopy()
  const { session, logout } = useAuth()
  const { pending, failure, run } = useAuthAction()
  const [invitation] = useState(readPendingInvitation)

  if (session.status !== 'authenticated') return null
  if (!session.user.email_verified) return <Navigate to="/verify-email" replace />
  if (invitation) return <Navigate to="/invitations/accept" replace />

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
      {session.user.is_super_admin && (
        <Link className="auth-button auth-button--primary" to="/platform/dashboard">
          <ShieldCheck aria-hidden="true" size={19} strokeWidth={1.75} />
          {companyCopy.platformEntry}
        </Link>
      )}
      <WorkspacePicker />
      <Link className="auth-button auth-button--secondary" to="/app/settings">
        {settingsCopy.personalTitle}
      </Link>
      <Link className="auth-button auth-button--secondary" to="/app/profile">
        {copy.profileTitle}
      </Link>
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
