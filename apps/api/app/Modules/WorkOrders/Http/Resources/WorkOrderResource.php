<?php

declare(strict_types=1);

namespace App\Modules\WorkOrders\Http\Resources;

use App\Modules\Companies\Models\CompanyMembership;
use App\Modules\Companies\Support\CompanyAccess;
use App\Modules\WorkOrders\Actions\WorkOrderWorkflow;
use App\Modules\WorkOrders\Models\WorkOrder;
use App\Modules\WorkOrders\Models\WorkOrderEvent;
use App\Modules\WorkOrders\Support\WorkOrderAccess;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class WorkOrderResource extends JsonResource
{
    public function __construct(WorkOrder $resource, private CompanyMembership $membership)
    {
        parent::__construct($resource);
    }

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        /** @var WorkOrder $record */
        $record = $this->resource;
        $technician = $record->assignedMembership;
        $manager = CompanyAccess::manager($this->membership);

        return [
            'id' => $record->public_id,
            'reference' => $record->public_id,
            'service_request_id' => $record->serviceRequest?->public_id,
            'service_request_status' => $record->serviceRequest?->status->value,
            'title' => $record->title,
            'description' => $record->description,
            'status' => $record->status->value,
            'held_from_status' => $record->held_from_status?->value,
            'assigned_technician' => $technician === null ? null : [
                'id' => $technician->public_id,
                'name' => trim($technician->user?->first_name.' '.$technician->user?->last_name),
            ],
            'contact_name' => $record->contact_name,
            'email' => $record->email,
            'phone' => $record->phone,
            'street' => $record->street,
            'house_number' => $record->house_number,
            'postal_code' => $record->postal_code,
            'city' => $record->city,
            'country_code' => $record->country_code,
            'created_at' => $record->created_at?->toISOString(),
            'updated_at' => $record->updated_at?->toISOString(),
            'editable' => WorkOrderAccess::editable($record, $this->membership),
            'can_assign' => WorkOrderAccess::assignable($record, $this->membership),
            'available_actions' => WorkOrderWorkflow::actions($record, $this->membership),
            ...($record->relationLoaded('events') ? [
                'history' => $record->events->map(static fn (WorkOrderEvent $event): array => [
                    'action' => $event->action,
                    'from_status' => $event->from_status?->value,
                    'to_status' => $event->to_status->value,
                    'reason' => $manager || in_array($event->action, ['hold', 'cancel'], true) ? $event->reason : null,
                    'actor_id' => $manager ? $event->actor?->public_id : null,
                    'previous_membership_id' => $manager ? $event->previousMembership?->public_id : null,
                    'assigned_membership_id' => $manager ? $event->assignedMembership?->public_id : null,
                    'expected_resume_date' => $event->expected_resume_date?->toDateString(),
                    'created_at' => $event->created_at?->toISOString(),
                ])->values()->all(),
            ] : []),
        ];
    }
}
