<?php

declare(strict_types=1);

namespace App\Modules\Technicians\Http\Resources;

use App\Modules\Technicians\Enums\UnavailabilityKind;
use App\Modules\Technicians\Models\TechnicianUnavailabilityPeriod;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class TechnicianPeriodResource extends JsonResource
{
    public function __construct(TechnicianUnavailabilityPeriod $resource, private bool $privateDetails)
    {
        parent::__construct($resource);
    }

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        /** @var TechnicianUnavailabilityPeriod $period */
        $period = $this->resource;

        return [
            'id' => $period->public_id,
            'kind' => $this->privateDetails ? $period->kind->value : UnavailabilityKind::Unavailable->value,
            'timezone' => $period->timezone,
            // Retain the local timestamp exactly; do not convert it to the application timezone.
            'starts_at' => str_replace(' ', 'T', substr((string) $period->getRawOriginal('starts_at'), 0, 16)),
            'ends_at' => str_replace(' ', 'T', substr((string) $period->getRawOriginal('ends_at'), 0, 16)),
            'reason' => $this->privateDetails ? $period->reason : null,
            'status' => $period->cancelled_at === null ? 'active' : 'cancelled',
            'cancelled_at' => $period->cancelled_at?->toISOString(),
            'created_at' => $period->created_at?->toISOString(),
            'updated_at' => $period->updated_at?->toISOString(),
        ];
    }
}
