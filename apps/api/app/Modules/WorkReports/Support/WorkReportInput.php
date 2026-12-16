<?php

declare(strict_types=1);

namespace App\Modules\WorkReports\Support;

use App\Modules\WorkReports\Enums\WorkReportOutcome;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

final class WorkReportInput
{
    /** @return array<string, mixed> */
    public static function fields(Request $request): array
    {
        /** @var array{
         * outcome: string,
         * summary: string,
         * notes?: string|null,
         * time_entries: array<array{date: string, kind: string, minutes: int|string, description?: string|null}>,
         * materials: array<array{description: string, quantity: string, unit: string}>
         * } $input
         */
        $input = $request->validate([
            'outcome' => ['required', Rule::enum(WorkReportOutcome::class)],
            'summary' => ['required', 'string', 'max:5000'],
            'notes' => ['nullable', 'string', 'max:5000'],
            'time_entries' => ['present', 'array', 'list', 'max:100'],
            'time_entries.*' => ['required', 'array:date,kind,minutes,description'],
            'time_entries.*.date' => ['required', 'date_format:Y-m-d', 'before_or_equal:today'],
            'time_entries.*.kind' => ['required', Rule::in(['labor', 'travel'])],
            'time_entries.*.minutes' => ['required', 'integer', 'min:1', 'max:1440'],
            'time_entries.*.description' => ['nullable', 'string', 'max:500'],
            'materials' => ['present', 'array', 'list', 'max:100'],
            'materials.*' => ['required', 'array:description,quantity,unit'],
            'materials.*.description' => ['required', 'string', 'max:200'],
            'materials.*.quantity' => ['bail', 'required', 'string', 'regex:/^(?:0|[1-9][0-9]{0,5})(?:\\.[0-9]{1,3})?$/', 'numeric', 'min:0.001', 'max:999999.999'],
            'materials.*.unit' => ['required', 'string', 'max:20'],
        ]);

        $times = [];
        $totals = [];
        foreach ($input['time_entries'] as $entry) {
            $minutes = (int) $entry['minutes'];
            $date = $entry['date'];
            $totals[$date] = ($totals[$date] ?? 0) + $minutes;
            if ($totals[$date] > 1440) {
                throw ValidationException::withMessages(['time_entries' => ['A report cannot contain more than 1440 minutes per date.']]);
            }
            $times[] = [
                'date' => $date,
                'kind' => $entry['kind'],
                'minutes' => $minutes,
                'description' => $entry['description'] ?? null,
            ];
        }

        $materials = [];
        foreach ($input['materials'] as $entry) {
            $materials[] = [
                'description' => $entry['description'],
                'quantity' => $entry['quantity'],
                'unit' => $entry['unit'],
            ];
        }

        return [
            'outcome' => $input['outcome'],
            'summary' => $input['summary'],
            'notes' => $input['notes'] ?? null,
            'time_entries' => $times,
            'materials' => $materials,
            'total_minutes' => array_sum($totals),
        ];
    }

    public static function version(Request $request): int
    {
        $request->validate(['version' => ['required', 'integer', 'min:1', 'max:2147483646']]);

        return $request->integer('version');
    }

    public static function reason(Request $request, bool $required): ?string
    {
        $request->validate(['reason' => [$required ? 'required' : 'nullable', 'string', 'max:2000']]);

        return $request->filled('reason') ? $request->string('reason')->toString() : null;
    }
}
