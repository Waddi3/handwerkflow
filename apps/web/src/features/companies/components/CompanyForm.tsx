import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'

import { AuthAlert, AuthButton, AuthField } from '@/features/auth/components/AuthControls'
import { useAuthAction } from '@/features/auth/hooks/useAuthAction'
import { readField } from '@/features/auth/utils/authForm'

import { companyApi } from '../api/companyApi'
import { useCompanyCopy } from '../hooks/useCompanyCopy'
import type { Company, CompanyProfileInput } from '../types/companies'
import type { CompanySettingsProfile } from '@/features/settings/types/settings'
import { companyErrorMessage, fieldError } from '../utils/companyErrors'

export function CompanyForm({
  company,
  onSave,
  returnTo,
}: {
  company?: Company | CompanySettingsProfile
  onSave?: (profile: CompanyProfileInput) => Promise<void>
  returnTo?: string
}) {
  const copy = useCompanyCopy()
  const navigate = useNavigate()
  const { pending, failure, run } = useAuthAction()
  const cancelPath =
    returnTo ??
    (company ? `/platform/companies/${encodeURIComponent(company.id)}` : '/platform/companies')

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const profile: CompanyProfileInput = {
      name: readField(form, 'name').trim(),
      email: readField(form, 'email').trim(),
      phone: readField(form, 'phone').trim() || null,
      street: readField(form, 'street').trim(),
      house_number: readField(form, 'house_number').trim(),
      postal_code: readField(form, 'postal_code').trim(),
      city: readField(form, 'city').trim(),
      country_code: readField(form, 'country_code').trim().toUpperCase(),
    }

    void run(async () => {
      if (onSave) {
        await onSave(profile)
        return
      }
      const result = company
        ? await companyApi.updateCompany(company.id, profile)
        : (
            await companyApi.createCompany({
              ...profile,
              slug: readField(form, 'slug').trim(),
              initial_admin_email: readField(form, 'initial_admin_email').trim(),
            })
          ).company

      navigate(`/platform/companies/${encodeURIComponent(result.id)}`, { replace: true })
    })
  }

  return (
    <section className="management-surface management-form-surface">
      {failure && <AuthAlert>{companyErrorMessage(failure, copy)}</AuthAlert>}
      <form className="management-form" onSubmit={handleSubmit}>
        <fieldset disabled={pending}>
          <h2>{copy.companyDetails}</h2>
          <AuthField
            label={copy.companyName}
            name="name"
            maxLength={255}
            autoComplete="organization"
            defaultValue={company?.name}
            required
            error={fieldError(failure, 'name', copy)}
          />
          {company ? (
            <AuthField
              label={copy.slug}
              name="existing_slug"
              defaultValue={company.slug}
              readOnly
            />
          ) : (
            <AuthField
              label={copy.slug}
              name="slug"
              maxLength={100}
              pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
              hint={copy.slugHint}
              autoComplete="off"
              required
              error={fieldError(failure, 'slug', copy)}
            />
          )}
          <div className="management-form-grid">
            <AuthField
              label={copy.companyEmail}
              name="email"
              type="email"
              autoComplete="email"
              maxLength={255}
              defaultValue={company?.email}
              required
              error={fieldError(failure, 'email', copy)}
            />
            <AuthField
              label={copy.phone}
              name="phone"
              type="tel"
              autoComplete="tel"
              maxLength={50}
              defaultValue={company?.phone ?? ''}
              error={fieldError(failure, 'phone', copy)}
            />
          </div>

          <h2>{copy.address}</h2>
          <div className="management-form-grid management-address-grid">
            <AuthField
              label={copy.street}
              name="street"
              maxLength={255}
              autoComplete="address-line1"
              defaultValue={company?.street}
              required
              error={fieldError(failure, 'street', copy)}
            />
            <AuthField
              label={copy.houseNumber}
              name="house_number"
              maxLength={20}
              defaultValue={company?.house_number}
              required
              error={fieldError(failure, 'house_number', copy)}
            />
          </div>
          <div className="management-form-grid management-city-grid">
            <AuthField
              label={copy.postalCode}
              name="postal_code"
              maxLength={20}
              autoComplete="postal-code"
              defaultValue={company?.postal_code}
              required
              error={fieldError(failure, 'postal_code', copy)}
            />
            <AuthField
              label={copy.city}
              name="city"
              maxLength={255}
              autoComplete="address-level2"
              defaultValue={company?.city}
              required
              error={fieldError(failure, 'city', copy)}
            />
            <AuthField
              label={copy.country}
              name="country_code"
              maxLength={2}
              pattern="[A-Za-z]{2}"
              autoComplete="country"
              defaultValue={company?.country_code ?? 'DE'}
              required
              error={fieldError(failure, 'country_code', copy)}
            />
          </div>
          {!company && (
            <>
              <h2>{copy.initialInvitations}</h2>
              <AuthField
                label={copy.initialAdmin}
                name="initial_admin_email"
                type="email"
                maxLength={255}
                required
                error={fieldError(failure, 'initial_admin_email', copy)}
              />
            </>
          )}
          <div className="management-actions">
            <AuthButton type="submit" pending={pending}>
              {company ? copy.save : copy.createCompany}
            </AuthButton>
            <Link className="auth-button auth-button--secondary" to={cancelPath}>
              {copy.cancel}
            </Link>
          </div>
        </fieldset>
      </form>
    </section>
  )
}
