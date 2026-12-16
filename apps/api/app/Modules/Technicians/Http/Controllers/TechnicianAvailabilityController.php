<?php

declare(strict_types=1);

namespace App\Modules\Technicians\Http\Controllers;

use App\Modules\Companies\Models\Company;
use App\Modules\Companies\Support\CompanyAccess;
use App\Modules\Scheduling\Support\SchedulingGuard;
use App\Modules\Technicians\Http\Resources\TechnicianPeriodResource;
use App\Modules\Technicians\Models\TechnicianProfile;
use App\Modules\Technicians\Models\TechnicianUnavailabilityPeriod;
use App\Modules\Technicians\Models\TechnicianWorkingHour;
use App\Modules\Technicians\Support\TechnicianAccess;
use App\Modules\Technicians\Support\TechnicianInput;
use App\Shared\Http\Responses\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class TechnicianAvailabilityController
{
    public function show(Request $request, Company $company, string $technician): JsonResponse
    {
        $actor = TechnicianAccess::membership($request, $company);
        $record = TechnicianAccess::record($company, $actor, $technician);
        $private = TechnicianAccess::administrator($actor) || TechnicianAccess::own($actor, $record);
        $request->validate([
            'from' => ['nullable', 'date_format:Y-m-d'],
            'to' => ['nullable', 'date_format:Y-m-d', ...($request->filled('from') ? ['after_or_equal:from'] : [])],
            'status' => ['nullable', Rule::in(['active', 'cancelled'])],
            'page' => ['sometimes', 'integer', 'min:1', 'max:100000'],
        ]);

        $query = $record->unavailability();

        if ($request->filled('from')) {
            $query->where('ends_at', '>', $request->string('from')->toString().' 00:00:00');
        }

        if ($request->filled('to')) {
            $query->whereDate('starts_at', '<=', $request->string('to')->toString());
        }

        if ($request->string('status')->toString() === 'active') {
            $query->whereNull('cancelled_at');
        } elseif ($request->string('status')->toString() === 'cancelled') {
            $query->whereNotNull('cancelled_at');
        }

        // Dispatchers only need active operational time blocks, never cancelled HR history.
        if (! $private) {
            $query->whereNull('cancelled_at');
        }

        $periods = $query->orderByDesc('starts_at')->orderByDesc('id')->paginate(20);

        return ApiResponse::success(data: [
            'timezone' => $record->timezone,
            'working_hours' => $this->hours($record),
            'unavailability' => [
                'items' => $periods->getCollection()->map(fn (TechnicianUnavailabilityPeriod $period) => new TechnicianPeriodResource($period, $private))->all(),
                'pagination' => [
                    'current_page' => $periods->currentPage(),
                    'last_page' => $periods->lastPage(),
                    'per_page' => $periods->perPage(),
                    'total' => $periods->total(),
                ],
            ],
        ]);
    }

    public function updateHours(Request $request, Company $company, string $technician): JsonResponse
    {
        $data = DB::transaction(function () use ($request, $company, $technician): array {
            $record = $this->lockRecord($request, $company, $technician);
            $windows = TechnicianInput::hours($request);
            SchedulingGuard::ensureHoursCompatible($record, $windows);
            $record->workingHours()->delete();

            foreach ($windows as $window) {
                $hour = new TechnicianWorkingHour;
                $hour->forceFill([
                    ...$window,
                    'company_id' => $record->company_id,
                    'technician_profile_id' => $record->getKey(),
                ])->save();
            }

            return [
                'timezone' => $record->timezone,
                'working_hours' => $this->hours($record),
            ];
        });

        return ApiResponse::success(data: $data);
    }

    public function storePeriod(Request $request, Company $company, string $technician): JsonResponse
    {
        $resource = DB::transaction(function () use ($request, $company, $technician): TechnicianPeriodResource {
            $record = $this->lockRecord($request, $company, $technician);
            $data = TechnicianInput::period($request);
            $this->noOverlap($record, $data['starts_at'], $data['ends_at']);
            SchedulingGuard::ensurePeriodCompatible($record, $data['starts_at'], $data['ends_at']);

            $period = new TechnicianUnavailabilityPeriod;
            $period->forceFill([
                ...$data,
                'timezone' => $record->timezone,
                'company_id' => $record->company_id,
                'technician_profile_id' => $record->getKey(),
                'created_by' => CompanyAccess::verifiedUser($request)->getKey(),
            ])->save();

            return new TechnicianPeriodResource($period->refresh(), true);
        });

        return ApiResponse::success(data: $resource, status: 201);
    }

    public function updatePeriod(Request $request, Company $company, string $technician, string $period): JsonResponse
    {
        $resource = DB::transaction(function () use ($request, $company, $technician, $period): TechnicianPeriodResource {
            $record = $this->lockRecord($request, $company, $technician);
            $entry = $record->unavailability()->where('public_id', $period)->firstOrFail();
            abort_unless($entry->cancelled_at === null, 409, 'Cancelled unavailability periods cannot be edited.');
            abort_unless($entry->timezone === $record->timezone, 409, 'Historical periods in an earlier timezone cannot be edited.');
            $data = TechnicianInput::period($request);
            $this->noOverlap($record, $data['starts_at'], $data['ends_at'], $entry);
            SchedulingGuard::ensurePeriodCompatible($record, $data['starts_at'], $data['ends_at']);
            $entry->forceFill($data)->save();

            return new TechnicianPeriodResource($entry->refresh(), true);
        });

        return ApiResponse::success(data: $resource);
    }

    public function cancelPeriod(Request $request, Company $company, string $technician, string $period): JsonResponse
    {
        $resource = DB::transaction(function () use ($request, $company, $technician, $period): TechnicianPeriodResource {
            $record = $this->lockRecord($request, $company, $technician);
            $entry = $record->unavailability()->where('public_id', $period)->firstOrFail();
            abort_unless($entry->cancelled_at === null, 409, 'This unavailability period is already cancelled.');
            $entry->forceFill([
                'cancelled_at' => now(),
                'cancelled_by' => CompanyAccess::verifiedUser($request)->getKey(),
            ])->save();

            return new TechnicianPeriodResource($entry->refresh(), true);
        });

        return ApiResponse::success(data: $resource);
    }

    private function lockRecord(Request $request, Company $company, string $technician): TechnicianProfile
    {
        $locked = TechnicianAccess::lockCompany($company);
        $actor = TechnicianAccess::membership($request, $locked);
        abort_unless(TechnicianAccess::administrator($actor), 403);

        return TechnicianAccess::record($locked, $actor, $technician);
    }

    /** @return list<array{weekday: int, starts_at: string, ends_at: string}> */
    private function hours(TechnicianProfile $record): array
    {
        return array_values($record->workingHours()->get()->map(static fn (TechnicianWorkingHour $hour): array => [
            'weekday' => (int) $hour->weekday,
            'starts_at' => substr((string) $hour->getRawOriginal('starts_at'), 0, 5),
            'ends_at' => substr((string) $hour->getRawOriginal('ends_at'), 0, 5),
        ])->all());
    }

    private function noOverlap(TechnicianProfile $record, string $start, string $end, ?TechnicianUnavailabilityPeriod $except = null): void
    {
        $query = $record->unavailability()->whereNull('cancelled_at')->where('timezone', $record->timezone)
            ->where('starts_at', '<', $end)->where('ends_at', '>', $start);

        if ($except !== null) {
            $query->where('id', '!=', $except->getKey());
        }

        abort_if($query->exists(), 409, 'Unavailability periods must not overlap.');
    }
}
