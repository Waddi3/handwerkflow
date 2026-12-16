<?php

declare(strict_types=1);

namespace App\Modules\ServiceRequests\Http\Resources;

use App\Modules\Companies\Models\Company;
use App\Modules\Scheduling\Support\PublicAppointmentProjection;
use App\Modules\ServiceRequests\Models\ServiceRequest;
use App\Modules\ServiceRequests\Models\ServiceRequestStatusEvent;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin ServiceRequest */
class PublicServiceRequestTrackingResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        /** @var ServiceRequest $record */
        $record = $this->resource;
        $company = $record->company;
        abort_unless($company instanceof Company && $company->isActive(), 404);

        return [
            'reference' => $record->public_id,
            'company_name' => $company->name,
            'company_email' => $company->email,
            'company_phone' => $company->phone,
            'status' => $record->status->value,
            'created_at' => $record->created_at?->toISOString(),
            'appointments' => PublicAppointmentProjection::forRequest($record),
            'timeline' => $record->statusEvents->map(static fn (ServiceRequestStatusEvent $event): array => [
                'status' => $event->to_status->value,
                'created_at' => $event->created_at?->toISOString(),
            ])->values()->all(),
        ];
    }
}
