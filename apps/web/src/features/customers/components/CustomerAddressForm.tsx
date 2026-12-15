import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'

import { AuthAlert, AuthButton, AuthField } from '@/features/auth/components/AuthControls'
import { useAuthAction } from '@/features/auth/hooks/useAuthAction'
import { useCompanyCopy } from '@/features/companies/hooks/useCompanyCopy'

import { customerApi } from '../api/customerApi'
import { useCustomerCopy } from '../hooks/useCustomerCopy'
import { customerPath } from '../types/customers'
import type { CustomerAddress } from '../types/customers'
import {
  customerErrorMessage,
  customerFieldError,
  readCustomerAddress,
} from '../utils/customerForm'

export function CustomerAddressForm({
  companyId,
  customerId,
  address,
}: {
  companyId: string
  customerId: string
  address: CustomerAddress | null
}) {
  const copy = useCustomerCopy()
  const common = useCompanyCopy()
  const navigate = useNavigate()
  const { pending, failure, run } = useAuthAction()
  const cancel = customerPath(companyId, customerId)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const input = readCustomerAddress(new FormData(event.currentTarget))
    void run(async () => {
      if (address) {
        await customerApi.updateAddress(companyId, customerId, address.id, input)
      } else {
        await customerApi.createAddress(companyId, customerId, input)
      }
      void navigate(cancel, { replace: true })
    })
  }

  return (
    <section className="management-surface management-form-surface">
      {failure && <AuthAlert>{customerErrorMessage(failure, copy, common)}</AuthAlert>}
      <form className="management-form" onSubmit={submit}>
        <fieldset disabled={pending}>
          <AuthField
            label={copy.label}
            name="label"
            placeholder={copy.labelPlaceholder}
            maxLength={100}
            defaultValue={address?.label ?? ''}
            error={customerFieldError(failure, 'label', copy)}
          />
          <div className="management-form-grid management-address-grid">
            <AuthField
              label={copy.street}
              name="street"
              required
              maxLength={255}
              defaultValue={address?.street ?? ''}
              error={customerFieldError(failure, 'street', copy)}
            />
            <AuthField
              label={copy.houseNumber}
              name="house_number"
              maxLength={20}
              defaultValue={address?.house_number ?? ''}
              error={customerFieldError(failure, 'house_number', copy)}
            />
          </div>
          <div className="management-form-grid management-city-grid">
            <AuthField
              label={copy.postalCode}
              name="postal_code"
              required
              maxLength={20}
              defaultValue={address?.postal_code ?? ''}
              error={customerFieldError(failure, 'postal_code', copy)}
            />
            <AuthField
              label={copy.city}
              name="city"
              required
              maxLength={255}
              defaultValue={address?.city ?? ''}
              error={customerFieldError(failure, 'city', copy)}
            />
            <AuthField
              label={copy.country}
              name="country_code"
              required
              maxLength={2}
              pattern="[A-Za-z]{2}"
              defaultValue={address?.country_code ?? 'DE'}
              error={customerFieldError(failure, 'country_code', copy)}
            />
          </div>
          <div className="management-actions">
            <AuthButton type="submit" pending={pending}>
              {address ? copy.save : copy.createAddress}
            </AuthButton>
            <Link className="auth-button auth-button--secondary" to={cancel}>
              {copy.cancel}
            </Link>
          </div>
        </fieldset>
      </form>
    </section>
  )
}
