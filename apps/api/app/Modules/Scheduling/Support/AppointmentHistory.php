<?php

declare(strict_types=1);

namespace App\Modules\Scheduling\Support;

use App\Models\User;
use App\Modules\Notifications\Support\NotificationRecorder;
use App\Modules\Scheduling\Models\Appointment;
use App\Modules\Scheduling\Models\AppointmentEvent;

final class AppointmentHistory
{
    /** @return array<string, mixed> */
    public static function snapshot(Appointment $record): array
    {
        return [
            'starts_at' => AppointmentTime::iso($record->getRawOriginal('starts_at')),
            'ends_at' => AppointmentTime::iso($record->getRawOriginal('ends_at')),
            'local_starts_at' => AppointmentTime::wall($record->getRawOriginal('local_starts_at')),
            'local_ends_at' => AppointmentTime::wall($record->getRawOriginal('local_ends_at')),
            'timezone' => $record->timezone,
            'status' => $record->status->value,
            'shared_with_customer' => $record->shared_with_customer,
            'notes' => $record->notes,
        ];
    }

    /** @param array<string, mixed>|null $previous */
    public static function record(Appointment $record, User $actor, string $action, ?array $previous, ?string $reason): void
    {
        $event = new AppointmentEvent;
        $event->forceFill([
            'company_id' => $record->company_id,
            'appointment_id' => $record->getKey(),
            'actor_id' => $actor->getKey(),
            'action' => $action,
            'previous' => $previous,
            'current' => self::snapshot($record),
            'reason' => $reason,
        ])->save();

        NotificationRecorder::appointment($record, $actor, $action, (int) $event->getKey());
    }
}
