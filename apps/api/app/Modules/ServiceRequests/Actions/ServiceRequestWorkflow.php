<?php

declare(strict_types=1);

namespace App\Modules\ServiceRequests\Actions;

use App\Models\User;
use App\Modules\Customers\Models\Customer;
use App\Modules\Customers\Models\CustomerAddress;
use App\Modules\Notifications\Support\NotificationRecorder;
use App\Modules\ServiceRequests\Enums\ServiceRequestStatus as Status;
use App\Modules\ServiceRequests\Models\ServiceRequest;
use App\Modules\ServiceRequests\Models\ServiceRequestStatusEvent;
use App\Modules\WorkOrders\Enums\WorkOrderStatus;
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
            Status::Accepted, Status::InProgress => [
                ...($record->status === Status::InProgress && self::canResolve($record) ? ['resolve'] : []),
                ...(! self::hasRunningWork($record) ? ['hold'] : []),
                ...(! self::hasNonCancelledWork($record) ? ['cancel'] : []),
            ],
            Status::OnHold => in_array($record->held_from_status, [Status::UnderReview, Status::Accepted, Status::InProgress], true)
                ? ['resume', ...(! self::hasNonCancelledWork($record) ? ['cancel'] : [])]
                : [],
            Status::Resolved => ['close'],
            default => [],
        };
    }

    private static function hasRunningWork(ServiceRequest $record): bool
    {
        if (array_key_exists('has_running_work_orders', $record->getAttributes())) {
            return (bool) $record->getAttribute('has_running_work_orders');
        }

        return $record->workOrders()->where('status', WorkOrderStatus::InProgress->value)->exists();
    }

    private static function hasNonCancelledWork(ServiceRequest $record): bool
    {
        if (array_key_exists('has_non_cancelled_work_orders', $record->getAttributes())) {
            return (bool) $record->getAttribute('has_non_cancelled_work_orders');
        }

        return $record->workOrders()->where('status', '!=', WorkOrderStatus::Cancelled->value)->exists();
    }

    private static function canResolve(ServiceRequest $record): bool
    {
        $completed = array_key_exists('has_completed_work_orders', $record->getAttributes())
            ? (bool) $record->getAttribute('has_completed_work_orders')
            : $record->workOrders()->where('status', WorkOrderStatus::Completed->value)->exists();
        $unfinished = array_key_exists('has_unfinished_work_orders', $record->getAttributes())
            ? (bool) $record->getAttribute('has_unfinished_work_orders')
            : $record->workOrders()->whereNotIn('status', [WorkOrderStatus::Completed->value, WorkOrderStatus::Cancelled->value])->exists();

        return $completed && ! $unfinished;
    }

    // Caller holds the company lock; the first authorized start advances the parent.
    public static function startedWork(ServiceRequest $record, User $actor): void
    {
        abort_unless(in_array($record->status, [Status::Accepted, Status::InProgress], true), 409);

        if ($record->status === Status::Accepted) {
            $record->forceFill(['status' => Status::InProgress])->save();
            self::event($record, $actor, 'start_work', Status::Accepted, Status::InProgress, null, null);
        }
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
            'resolve' => Status::Resolved,
            'close' => Status::Closed,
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

        if ($action === 'create' && $actor === null) {
            NotificationRecorder::publicRequest($record, (int) $event->getKey());
        }
    }
}
