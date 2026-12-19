<?php

declare(strict_types=1);

namespace App\Modules\Scheduling\Http\Resources;

use App\Modules\Companies\Models\CompanyMembership;
use App\Modules\Companies\Support\CompanyAccess;
use App\Modules\Scheduling\Models\Appointment;
use App\Modules\Scheduling\Models\AppointmentEvent;
use App\Modules\Scheduling\Support\AppointmentHistory;
use App\Modules\WorkOrders\Enums\WorkOrderStatus;
use App\Modules\WorkOrders\Models\WorkOrder;
use App\Modules\WorkOrders\Support\WorkOrderAccess;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AppointmentResource extends JsonResource
{
    public function __construct(Appointment $resource, private CompanyMembership $actor)
    {
        parent::__construct($resource);
    }

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        /** @var Appointment $record */
        $record = $this->resource;
        $order = $record->workOrder;
        $profile = $record->technician;
        $membership = $profile?->membership;
        $manager = CompanyAccess::manager($this->actor);

        return [
            'id' => $record->public_id,
            ...AppointmentHistory::snapshot($record),
            'work_order_id' => $order?->public_id,
            'service_request_id' => $order?->serviceRequest?->public_id,
            'work_order_title' => $order?->title,
            'work_order_status' => $order?->status->value,
            'technician_id' => $profile?->public_id,
            'membership_id' => $membership?->public_id,
            'technician_name' => trim($membership?->user?->first_name.' '.$membership?->user?->last_name),
            'contact_name' => $order?->contact_name,
            'street' => $order?->street,
            'house_number' => $order?->house_number,
            'postal_code' => $order?->postal_code,
            'city' => $order?->city,
            'country_code' => $order?->country_code,
            'created_at' => $record->created_at?->toISOString(),
            'updated_at' => $record->updated_at?->toISOString(),
            'cancelled_at' => $record->cancelled_at?->toISOString(),
            'cancellation_reason' => $manager ? $record->cancellation_reason : null,
            'can_cancel' => $manager && $record->isOpen(),
            'can_reschedule' => $manager && $record->isOpen()
                && (string) $record->getRawOriginal('starts_at') > now('UTC')->format('Y-m-d H:i:s')
                && $order instanceof WorkOrder && WorkOrderAccess::parentReady($order)
                && in_array($order->status, [WorkOrderStatus::Assigned, WorkOrderStatus::InProgress], true),
            ...($manager && $record->relationLoaded('events') ? [
                'history' => $record->events->map(static fn (AppointmentEvent $event): array => [
                    'action' => $event->action,
                    'previous' => $event->previous,
                    'current' => $event->current,
                    'reason' => $event->reason,
                    'actor_id' => $event->actor?->public_id,
                    'created_at' => $event->created_at?->toISOString(),
                ])->values()->all(),
            ] : []),
        ];
    }
}
