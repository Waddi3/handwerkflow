import type { CompanyCopy } from '@/features/companies/hooks/useCompanyCopy'
import { companyErrorMessage } from '@/features/companies/utils/companyErrors'
import { field } from '@/features/service-requests/utils/requestForm'
import type { ApiFailure } from '@/shared/lib/api/errors'

import type { WorkOrderCopy } from '../hooks/useWorkOrderCopy'
import type { WorkOrderAction, WorkOrderInput, WorkOrderTransitionInput } from '../types/workOrders'

export function orderInput(form: FormData): WorkOrderInput {
  return { title: field(form, 'title'), description: field(form, 'description') }
}

export function transitionInput(form: FormData, action: WorkOrderAction): WorkOrderTransitionInput {
  return {
    reason: field(form, 'reason') || null,
    ...(action === 'hold'
      ? { expected_resume_date: field(form, 'expected_resume_date') || null }
      : {}),
  }
}

export function orderError(failure: ApiFailure, copy: WorkOrderCopy, common: CompanyCopy): string {
  return failure.status === 409 ? copy.conflict : companyErrorMessage(failure, common)
}

export function orderFieldError(
  failure: ApiFailure | null,
  name: string,
  copy: WorkOrderCopy,
): string | undefined {
  return failure?.fieldErrors[name]?.length ? copy.invalidField : undefined
}
