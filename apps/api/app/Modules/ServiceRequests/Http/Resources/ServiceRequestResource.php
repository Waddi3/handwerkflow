<?php

declare(strict_types=1);

namespace App\Modules\ServiceRequests\Http\Resources;

use App\Modules\ServiceRequests\Actions\ServiceRequestWorkflow;
use App\Modules\ServiceRequests\Models\ServiceRequest;
use App\Modules\ServiceRequests\Models\ServiceRequestStatusEvent;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin ServiceRequest */
class ServiceRequestResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        /** @var ServiceRequest $record */
        $record = $this->resource;

        return [
            'id' => $record->public_id,
            'reference' => $record->public_id,
            'source' => $record->source,
            'status' => $record->status->value,
            'held_from_status' => $record->held_from_status?->value,
            'subject' => $record->subject,
            'description' => $record->description,
            'customer_id' => $record->customer?->public_id,
            'customer_address_id' => $record->customerAddress?->public_id,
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
            'editable' => $record->status->isEditable(),
            'available_actions' => ServiceRequestWorkflow::actions($record),
            ...($record->relationLoaded('statusEvents') ? [
                'history' => $record->statusEvents->map(static fn (ServiceRequestStatusEvent $event): array => [
                    'action' => $event->action,
                    'from_status' => $event->from_status?->value,
                    'to_status' => $event->to_status->value,
                    'reason' => $event->reason,
                    'actor_id' => $event->actor?->public_id,
                    'expected_resume_date' => $event->expected_resume_date?->toDateString(),
                    'created_at' => $event->created_at?->toISOString(),
                ])->values()->all(),
            ] : []),
        ];
    }
}
