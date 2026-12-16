<?php

declare(strict_types=1);

namespace App\Modules\ServiceRequests\Actions;

use App\Models\User;
use App\Modules\Customers\Models\Customer;
use App\Modules\Customers\Models\CustomerAddress;
use App\Modules\ServiceRequests\Enums\ServiceRequestStatus as Status;
use App\Modules\ServiceRequests\Models\ServiceRequest;
use App\Modules\ServiceRequests\Models\ServiceRequestStatusEvent;
use Illuminate\Http\Request;

final class ServiceRequestWorkflow
{
    /** @return list<string> */
    public static function actions(ServiceRequest $record): array
    {
        return match ($record->status) {
            Status::NewRequest => ['review', 'cancel'],
            Status::UnderReview => [
                ...($record->customer_id !== null && $record->customer_address_id !== null ? ['accept'] : []),
                'reject', 'hold', 'cancel',
            ],
            Status::Accepted => ['hold', 'cancel'],
            Status::OnHold => in_array($record->held_from_status, [Status::UnderReview, Status::Accepted], true)
                ? ['resume', 'cancel']
                : [],
            // Execution, resolution and closure belong to the subsequent work-order/report integration.
            default => [],
        };
    }

    public static function created(ServiceRequest $record, ?User $actor): void
    {
        self::event($record, $actor, 'create', null, Status::NewRequest, null, null);
    }

    public static function transition(ServiceRequest $record, User $actor, Request $request, string $action): void
    {
        abort_unless(in_array($action, self::actions($record), true), 409, 'This status transition is not available.');

        $request->validate([
            'reason' => [in_array($action, ['reject', 'hold', 'cancel'], true) ? 'required' : 'nullable', 'string', 'max:2000'],
            'expected_resume_date' => $action === 'hold'
                ? ['nullable', 'date_format:Y-m-d', 'after_or_equal:today']
                : ['prohibited'],
        ]);

        $from = $record->status;
        $to = match ($action) {
            'review' => Status::UnderReview,
            'accept' => Status::Accepted,
            'reject' => Status::Rejected,
            'hold' => Status::OnHold,
            'resume' => $record->held_from_status,
            'cancel' => Status::Cancelled,
            default => null,
        };

        abort_unless($to instanceof Status, 409);

        if ($to === Status::Accepted) {
            $customer = $record->customer;
            $address = $record->customerAddress;
            abort_unless(
                $customer instanceof Customer && ! $customer->isArchived()
                && $address instanceof CustomerAddress && ! $address->isArchived(),
                409,
                'An active customer and service location are required before acceptance.',
            );
        }

        $record->forceFill([
            'status' => $to,
            'held_from_status' => $to === Status::OnHold ? $from : null,
        ])->save();

        self::event(
            $record,
            $actor,
            $action,
            $from,
            $to,
            $request->filled('reason') ? $request->string('reason')->toString() : null,
            $request->filled('expected_resume_date') ? $request->string('expected_resume_date')->toString() : null,
        );
    }

    private static function event(
        ServiceRequest $record,
        ?User $actor,
        string $action,
        ?Status $from,
        Status $to,
        ?string $reason,
        ?string $expectedResumeDate,
    ): void {
        $event = new ServiceRequestStatusEvent;
        $event->forceFill([
            'service_request_id' => $record->getKey(),
            'actor_id' => $actor?->getKey(),
            'action' => $action,
            'from_status' => $from,
            'to_status' => $to,
            'reason' => $reason,
            'expected_resume_date' => $expectedResumeDate,
        ])->save();
    }
}
