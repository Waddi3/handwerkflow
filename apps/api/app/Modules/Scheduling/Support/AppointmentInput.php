<?php

declare(strict_types=1);

namespace App\Modules\Scheduling\Support;

use App\Modules\Technicians\Models\TechnicianProfile;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

final class AppointmentInput
{
    /** @return array{starts_at: string, ends_at: string, local_starts_at: string, local_ends_at: string, timezone: string, shared_with_customer: bool, notes: string|null} */
    public static function fields(Request $request, TechnicianProfile $profile): array
    {
        $request->validate([
            'starts_at' => ['required', 'date_format:Y-m-d\TH:i'],
            'ends_at' => ['required', 'date_format:Y-m-d\TH:i'],
            'timezone' => ['required', 'string', 'max:64', 'timezone'],
            'shared_with_customer' => ['required', 'boolean'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);

        $timezone = $request->string('timezone')->toString();
        abort_unless($timezone === $profile->timezone, 409, 'The technician timezone changed. Refresh before scheduling.');
        $start = AppointmentTime::local($request->string('starts_at')->toString(), $timezone, 'starts_at');
        $end = AppointmentTime::local($request->string('ends_at')->toString(), $timezone, 'ends_at');

        if ($start->format('Y-m-d') !== $end->format('Y-m-d') || $end <= $start
            || $start->getOffset() !== $end->getOffset()) {
            throw ValidationException::withMessages(['ends_at' => ['Use a positive same-day interval that does not cross a timezone offset change.']]);
        }
        if ($start->getTimestamp() <= now()->getTimestamp()) {
            throw ValidationException::withMessages(['starts_at' => ['The appointment must start in the future.']]);
        }

        return [
            'starts_at' => AppointmentTime::utc($start),
            'ends_at' => AppointmentTime::utc($end),
            'local_starts_at' => $start->format('Y-m-d H:i:s'),
            'local_ends_at' => $end->format('Y-m-d H:i:s'),
            'timezone' => $timezone,
            'shared_with_customer' => $request->boolean('shared_with_customer'),
            'notes' => $request->filled('notes') ? $request->string('notes')->toString() : null,
        ];
    }
}
