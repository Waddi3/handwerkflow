import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'

import { AuthAlert, AuthButton, AuthField } from '@/features/auth/components/AuthControls'
import { useAuthAction } from '@/features/auth/hooks/useAuthAction'
import { useCompanyCopy } from '@/features/companies/hooks/useCompanyCopy'

import { customerApi } from '../api/customerApi'
import { useCustomerCopy } from '../hooks/useCustomerCopy'
import { customerPath, customersPath } from '../types/customers'
import type { Customer, CustomerType } from '../types/customers'
import {
  customerErrorMessage,
  customerFieldError,
  readCustomerProfile,
} from '../utils/customerForm'

export function CustomerForm({ companyId, customer }: { companyId: string; customer?: Customer }) {
  const copy = useCustomerCopy()
  const common = useCompanyCopy()
  const navigate = useNavigate()
  const { pending, failure, run } = useAuthAction()
  const [type, setType] = useState<CustomerType>(customer?.type ?? 'individual')
  const cancel = customer ? customerPath(companyId, customer.id) : customersPath(companyId)
  const individual = type === 'individual'

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const profile = readCustomerProfile(new FormData(event.currentTarget), type)
    void run(async () => {
      const result = customer
        ? await customerApi.updateCustomer(companyId, customer.id, profile)
        : await customerApi.createCustomer(companyId, profile)
      void navigate(customerPath(companyId, result.id), { replace: true })
    })
  }

  return (
    <section className="management-surface management-form-surface">
      {failure && <AuthAlert>{customerErrorMessage(failure, copy, common)}</AuthAlert>}
      <form className="management-form" onSubmit={submit}>
        <fieldset disabled={pending}>
          <label className="customer-select-label">
            {copy.type}
            <select
              name="type"
              value={type}
              onChange={(event) =>
                setType(event.target.value === 'business' ? 'business' : 'individual')
              }
            >
              <option value="individual">{copy.types.individual}</option>
              <option value="business">{copy.types.business}</option>
            </select>
          </label>
          {!individual && (
            <AuthField
              label={copy.businessName}
              name="business_name"
              required
              maxLength={255}
              defaultValue={customer?.business_name ?? ''}
              error={customerFieldError(failure, 'business_name', copy)}
            />
          )}
          <div className="management-form-grid">
            <AuthField
              label={individual ? copy.firstName : copy.contactFirstName}
              name="first_name"
              required={individual}
              maxLength={100}
              defaultValue={customer?.first_name ?? ''}
              error={customerFieldError(failure, 'first_name', copy)}
            />
            <AuthField
              label={individual ? copy.lastName : copy.contactLastName}
              name="last_name"
              required={individual}
              maxLength={100}
              defaultValue={customer?.last_name ?? ''}
              error={customerFieldError(failure, 'last_name', copy)}
            />
          </div>
          <div className="management-form-grid">
            <AuthField
              label={copy.emailOptional}
              name="email"
              type="email"
              maxLength={255}
              defaultValue={customer?.email ?? ''}
              error={customerFieldError(failure, 'email', copy)}
            />
            <AuthField
              label={copy.phoneOptional}
              name="phone"
              type="tel"
              maxLength={50}
              defaultValue={customer?.phone ?? ''}
              error={customerFieldError(failure, 'phone', copy)}
            />
          </div>
          <div className="management-actions">
            <AuthButton type="submit" pending={pending}>
              {customer ? copy.save : copy.createCustomer}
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
