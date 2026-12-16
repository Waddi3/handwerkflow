<?php

declare(strict_types=1);

namespace App\Modules\Scheduling\Support;

use App\Modules\Scheduling\Models\Appointment;
use App\Modules\ServiceRequests\Models\ServiceRequest;

final class PublicAppointmentProjection
{
    /** @return list<array<string, string>> */
    public static function forRequest(ServiceRequest $request): array
    {
        // Only explicitly shared appointments of the bearer-token request.
        // Never expose internal IDs, technician identity, notes or reasons.
        return array_values(Appointment::query()->where('company_id', $request->company_id)
            ->whereHas('workOrder', fn ($query) => $query->where('service_request_id', $request->getKey()))
            ->where('shared_with_customer', true)->orderBy('starts_at')->orderBy('id')->get()
            ->map(static fn (Appointment $record): array => [
                'status' => $record->status->value,
                'starts_at' => AppointmentTime::iso($record->getRawOriginal('starts_at')),
                'ends_at' => AppointmentTime::iso($record->getRawOriginal('ends_at')),
                'timezone' => (string) $record->timezone,
            ])->all());
    }
}
