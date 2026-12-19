import { useCallback, useState } from 'react'
import type { FormEvent } from 'react'
import { MailPlus } from 'lucide-react'

import { AuthAlert, AuthButton, AuthField } from '@/features/auth/components/AuthControls'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { useAuthAction } from '@/features/auth/hooks/useAuthAction'
import { readField } from '@/features/auth/utils/authForm'

import { companyApi } from '../api/companyApi'
import { useCompanyCopy } from '../hooks/useCompanyCopy'
import { useRemoteResource } from '@/shared/hooks/useRemoteResource'
import type { CompanyInvitation, CompanyRole, InvitationScope } from '../types/companies'
import { companyErrorMessage, fieldError } from '../utils/companyErrors'
import { Badge, LocalDate, Pagination, RemotePanel, RoleBadges } from './CompanyUi'

const fixedRoles: CompanyRole[] = ['company_admin', 'dispatcher', 'technician']
function isCompanyRole(value: FormDataEntryValue): value is CompanyRole {
  return value === 'company_admin' || value === 'dispatcher' || value === 'technician'
}

export function InvitationPanel({
  scope,
  companyId,
  companyActive = true,
}: {
  scope: InvitationScope
  companyId: string
  companyActive?: boolean
}) {
  const copy = useCompanyCopy()
  const { session } = useAuth()
  const [page, setPage] = useState(1)
  const { pending, failure, run, showValidationErrors } = useAuthAction()
  const load = useCallback(
    (signal: AbortSignal) => companyApi.listInvitations(scope, companyId, page, signal),
    [scope, companyId, page],
  )
  const { resource, reload } = useRemoteResource(
    `${session.user?.id ?? ''}:${scope}:${companyId}:${page}`,
    load,
  )

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const email = readField(data, 'email').trim()
    const roles = data.getAll('roles').filter(isCompanyRole)

    if (scope === 'company' && roles.length === 0) {
      showValidationErrors({ roles: [copy.roleRequired] })
      return
    }

    void run(async () => {
      await companyApi.invite(scope, companyId, scope === 'platform' ? { email } : { email, roles })
      form.reset()
      setPage(1)
      reload()
    })
  }

  function mutate(invitation: CompanyInvitation, action: 'resend' | 'revoke') {
    if (action === 'revoke' && !window.confirm(copy.revokeConfirm)) return
    void run(async () => {
      await companyApi[action](scope, companyId, invitation.id)
      reload()
    })
  }

  return (
    <section className="management-surface invitation-panel">
      <header className="management-section-header">
        <h2>{scope === 'platform' ? copy.initialInvitations : copy.invitations}</h2>
        <p>{scope === 'platform' ? copy.inviteInitialHelp : copy.inviteDescription}</p>
      </header>
      {failure && <AuthAlert>{companyErrorMessage(failure, copy)}</AuthAlert>}
      <RemotePanel resource={resource} retry={reload}>
        {({ items, pagination }) => {
          const canInvite =
            companyActive &&
            (scope === 'company' ||
              (page === 1 && items.every((item) => item.status === 'revoked')))
          return (
            <>
              {canInvite && (
                <form className="management-form invitation-form" onSubmit={handleSubmit}>
                  <fieldset disabled={pending}>
                    <h3>{scope === 'platform' ? copy.inviteInitial : copy.inviteMember}</h3>
                    <AuthField
                      label={copy.email}
                      name="email"
                      type="email"
                      required
                      maxLength={255}
                      error={fieldError(failure, 'email', copy)}
                    />
                    {scope === 'company' && (
                      <fieldset className="role-fieldset">
                        <legend>{copy.roles}</legend>
                        {fixedRoles.map((role) => (
                          <label key={role}>
                            <input
                              type="checkbox"
                              name="roles"
                              value={role}
                              defaultChecked={role === 'technician'}
                            />
                            {copy.roleNames[role]}
                          </label>
                        ))}
                        {failure?.fieldErrors.roles?.length ? (
                          <p className="auth-field-error">{copy.roleRequired}</p>
                        ) : null}
                      </fieldset>
                    )}
                    <div className="management-actions">
                      <AuthButton type="submit" pending={pending}>
                        <MailPlus size={18} aria-hidden="true" />
                        {copy.sendInvite}
                      </AuthButton>
                    </div>
                  </fieldset>
                </form>
              )}

              {items.length ? (
                <div className="invitation-list">
                  {items.map((invitation) => {
                    const unresolved =
                      invitation.status === 'pending' || invitation.status === 'expired'
                    return (
                      <article key={invitation.id} className="invitation-row">
                        <div className="invitation-row-main">
                          <strong>{invitation.email}</strong>
                          <RoleBadges roles={invitation.roles} />
                        </div>
                        <div className="invitation-row-status">
                          <Badge
                            tone={
                              invitation.status === 'accepted'
                                ? 'success'
                                : invitation.status === 'pending'
                                  ? 'warning'
                                  : 'neutral'
                            }
                          >
                            {copy.invitationStatuses[invitation.status]}
                          </Badge>
                          <span>
                            {copy.expires}: <LocalDate value={invitation.expires_at} />
                          </span>
                          <span
                            className={
                              invitation.notification_status === 'failed'
                                ? 'management-danger-text'
                                : ''
                            }
                          >
                            {copy.notificationStatuses[invitation.notification_status]}
                          </span>
                        </div>
                        {unresolved && (
                          <div className="management-actions invitation-row-actions">
                            <button
                              className="management-small-button"
                              type="button"
                              disabled={pending || !companyActive}
                              onClick={() => mutate(invitation, 'resend')}
                            >
                              {copy.resend}
                            </button>
                            <button
                              className="management-small-button danger"
                              type="button"
                              disabled={pending}
                              onClick={() => mutate(invitation, 'revoke')}
                            >
                              {copy.revoke}
                            </button>
                          </div>
                        )}
                      </article>
                    )
                  })}
                </div>
              ) : (
                <p className="management-empty-inline">{copy.noInvitations}</p>
              )}
              <p className="management-hint">{copy.notificationHint}</p>
              <Pagination metadata={pagination} setPage={setPage} />
            </>
          )
        }}
      </RemotePanel>
    </section>
  )
}
