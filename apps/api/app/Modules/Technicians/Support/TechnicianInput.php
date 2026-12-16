<?php

declare(strict_types=1);

namespace App\Modules\Technicians\Support;

use App\Modules\Technicians\Enums\UnavailabilityKind;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

final class TechnicianInput
{
    /** @return array<string, mixed> */
    public static function profile(Request $request): array
    {
        $data = $request->validate([
            'specialization' => ['nullable', 'string', 'max:120'],
            'skills' => ['present', 'array', 'list', 'max:20'],
            'skills.*' => ['required', 'string', 'max:80', 'distinct:ignore_case'],
            'work_phone' => ['nullable', 'string', 'max:50'],
            'timezone' => ['required', 'string', 'max:64', 'timezone'],
        ]);

        return [
            'specialization' => $data['specialization'] ?? null,
            'skills' => $data['skills'],
            'work_phone' => $data['work_phone'] ?? null,
            'timezone' => $data['timezone'],
        ];
    }

    /** @return list<array{weekday: int, starts_at: string, ends_at: string}> */
    public static function hours(Request $request): array
    {
        $data = $request->validate([
            'working_hours' => ['present', 'array', 'list', 'max:28'],
            'working_hours.*' => ['required', 'array:weekday,starts_at,ends_at'],
            'working_hours.*.weekday' => ['required', 'integer', 'between:1,7'],
            'working_hours.*.starts_at' => ['required', 'date_format:H:i'],
            'working_hours.*.ends_at' => ['required', 'date_format:H:i'],
        ]);

        /** @var list<array{weekday: int|string, starts_at: string, ends_at: string}> $input */
        $input = $data['working_hours'];
        $windows = [];

        foreach ($input as $index => $window) {
            if ($window['starts_at'] >= $window['ends_at']) {
                throw ValidationException::withMessages([
                    'working_hours.'.$index.'.ends_at' => ['The end time must be after the start time on the same day.'],
                ]);
            }

            $windows[] = [
                'weekday' => (int) $window['weekday'],
                'starts_at' => $window['starts_at'],
                'ends_at' => $window['ends_at'],
            ];
        }

        usort($windows, static fn (array $a, array $b): int => [$a['weekday'], $a['starts_at']] <=> [$b['weekday'], $b['starts_at']]);
        $previous = [];

        foreach ($windows as $window) {
            $day = $window['weekday'];

            if (isset($previous[$day]) && $window['starts_at'] < $previous[$day]) {
                throw ValidationException::withMessages(['working_hours' => ['Working-hour intervals cannot overlap.']]);
            }

            $previous[$day] = $window['ends_at'];
        }

        return $windows;
    }

    /** @return array{kind: string, starts_at: string, ends_at: string, reason: string|null} */
    public static function period(Request $request): array
    {
        $request->validate([
            'kind' => ['required', Rule::enum(UnavailabilityKind::class)],
            'starts_at' => ['required', 'date_format:Y-m-d\TH:i'],
            'ends_at' => ['required', 'date_format:Y-m-d\TH:i', 'after:starts_at'],
            'reason' => ['nullable', 'string', 'max:500'],
        ]);

        return [
            'kind' => $request->string('kind')->toString(),
            'starts_at' => str_replace('T', ' ', $request->string('starts_at')->toString()).':00',
            'ends_at' => str_replace('T', ' ', $request->string('ends_at')->toString()).':00',
            'reason' => $request->filled('reason') ? $request->string('reason')->toString() : null,
        ];
    }
}
