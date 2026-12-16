<?php

declare(strict_types=1);

namespace App\Modules\Technicians\Http\Controllers;

use App\Modules\Companies\Enums\CompanyRole;
use App\Modules\Companies\Models\Company;
use App\Modules\Companies\Models\CompanyMembership;
use App\Modules\Companies\Support\CompanyAccess;
use App\Modules\Scheduling\Support\SchedulingGuard;
use App\Modules\Technicians\Enums\TechnicianStatus;
use App\Modules\Technicians\Http\Resources\TechnicianProfileResource;
use App\Modules\Technicians\Models\TechnicianProfile;
use App\Modules\Technicians\Support\TechnicianAccess;
use App\Modules\Technicians\Support\TechnicianInput;
use App\Modules\WorkOrders\Support\WorkOrderAccess;
use App\Shared\Http\Responses\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class TechnicianController
{
    public function index(Request $request, Company $company): JsonResponse
    {
        $actor = TechnicianAccess::membership($request, $company);
        abort_unless(TechnicianAccess::directory($actor), 403);
        $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', Rule::enum(TechnicianStatus::class)],
            'page' => ['sometimes', 'integer', 'min:1', 'max:100000'],
        ]);

        $query = TechnicianAccess::query($company);

        if (! TechnicianAccess::administrator($actor)) {
            $query->where('status', TechnicianStatus::Active->value)
                ->whereIn('company_membership_id', TechnicianAccess::eligibleMemberships($company)->select('id'));
        }

        if ($request->filled('status')) {
            $query->where('status', $request->string('status')->toString());
        }

        $search = trim($request->string('search')->toString());

        if ($search !== '') {
            $pattern = '%'.addcslashes($search, '\\%_').'%';
            $query->where(function ($query) use ($pattern): void {
                $query->whereRaw("concat_ws(' ', specialization, skills::text) ILIKE ?", [$pattern])
                    ->orWhereHas('membership.user', fn ($query) => $query->whereRaw(
                        "concat_ws(' ', first_name, last_name) ILIKE ?", [$pattern],
                    ));
            });
        }

        $records = $query->orderByDesc('id')->paginate(20);

        return ApiResponse::success(data: [
            'items' => $records->getCollection()->map(fn (TechnicianProfile $record) => new TechnicianProfileResource($record, $actor))->all(),
            'pagination' => [
                'current_page' => $records->currentPage(),
                'last_page' => $records->lastPage(),
                'per_page' => $records->perPage(),
                'total' => $records->total(),
            ],
        ]);
    }

    public function eligibleMembers(Request $request, Company $company): JsonResponse
    {
        $actor = TechnicianAccess::membership($request, $company);
        abort_unless(TechnicianAccess::administrator($actor), 403);
        $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'page' => ['sometimes', 'integer', 'min:1', 'max:100000'],
        ]);

        $query = TechnicianAccess::unconfiguredMemberships($company)->with('user');
        $search = trim($request->string('search')->toString());

        if ($search !== '') {
            $query->whereHas('user', fn ($query) => $query->whereRaw(
                "concat_ws(' ', first_name, last_name, email) ILIKE ?",
                ['%'.addcslashes($search, '\\%_').'%'],
            ));
        }

        $records = $query->orderBy('id')->paginate(20);

        return ApiResponse::success(data: [
            'items' => $records->getCollection()->map(static fn (CompanyMembership $membership): array => [
                'id' => $membership->public_id,
                'name' => trim($membership->user?->first_name.' '.$membership->user?->last_name),
                'email' => $membership->user?->email,
            ])->all(),
            'pagination' => [
                'current_page' => $records->currentPage(),
                'last_page' => $records->lastPage(),
                'per_page' => $records->perPage(),
                'total' => $records->total(),
            ],
        ]);
    }

    public function me(Request $request, Company $company): JsonResponse
    {
        $actor = TechnicianAccess::membership($request, $company);
        abort_unless(TechnicianAccess::hasRole($actor, CompanyRole::Technician), 403);
        $record = TechnicianAccess::query($company)->where('company_membership_id', $actor->getKey())->firstOrFail();

        return ApiResponse::success(data: new TechnicianProfileResource($record, $actor));
    }

    public function show(Request $request, Company $company, string $technician): JsonResponse
    {
        $actor = TechnicianAccess::membership($request, $company);

        return ApiResponse::success(data: new TechnicianProfileResource(TechnicianAccess::record($company, $actor, $technician), $actor));
    }

    public function store(Request $request, Company $company): JsonResponse
    {
        $resource = DB::transaction(function () use ($request, $company): TechnicianProfileResource {
            $locked = TechnicianAccess::lockCompany($company);
            $actor = $this->administrator($request, $locked);
            $request->validate(['membership_id' => ['required', 'string', 'max:26']]);
            $fields = TechnicianInput::profile($request);
            $membership = TechnicianAccess::eligibleMemberships($locked)
                ->where('public_id', $request->string('membership_id')->toString())->firstOrFail();
            abort_if(TechnicianProfile::query()->where('company_id', $locked->getKey())
                ->where('company_membership_id', $membership->getKey())->exists(), 409, 'This membership already has a technician profile.');

            $record = new TechnicianProfile;
            $record->forceFill([
                ...$fields,
                'company_id' => $locked->getKey(),
                'company_membership_id' => $membership->getKey(),
                'created_by' => CompanyAccess::verifiedUser($request)->getKey(),
            ])->save();

            return $this->resource($record, $actor);
        });

        return ApiResponse::success(data: $resource, status: 201);
    }

    public function update(Request $request, Company $company, string $technician): JsonResponse
    {
        $resource = DB::transaction(function () use ($request, $company, $technician): TechnicianProfileResource {
            $locked = TechnicianAccess::lockCompany($company);
            $actor = $this->administrator($request, $locked);
            $record = TechnicianAccess::record($locked, $actor, $technician);
            $fields = TechnicianInput::profile($request);

            if ($record->timezone !== $fields['timezone']) {
                SchedulingGuard::ensureTimezoneFree($record);
                abort_if($record->workingHours()->exists() || $record->unavailability()->whereNull('cancelled_at')
                    ->where('ends_at', '>', now($record->timezone)->format('Y-m-d H:i:s'))->exists(),
                    409, 'Clear working hours and cancel current or future unavailability periods before changing the timezone.');
            }

            $record->forceFill($fields)->save();

            return $this->resource($record, $actor);
        });

        return ApiResponse::success(data: $resource);
    }

    public function deactivate(Request $request, Company $company, string $technician): JsonResponse
    {
        $resource = DB::transaction(function () use ($request, $company, $technician): TechnicianProfileResource {
            $locked = TechnicianAccess::lockCompany($company);
            $actor = $this->administrator($request, $locked);
            $record = TechnicianAccess::record($locked, $actor, $technician);
            $request->validate(['reason' => ['required', 'string', 'max:2000']]);
            abort_unless($record->isActive(), 409, 'This technician profile is already inactive.');
            $membership = $record->membership;
            abort_unless($membership instanceof CompanyMembership, 409);

            WorkOrderAccess::ensureNoOpenAssignments($membership);

            $record->forceFill([
                'status' => TechnicianStatus::Inactive,
                'deactivated_at' => now(),
                'deactivated_by' => CompanyAccess::verifiedUser($request)->getKey(),
                'deactivation_reason' => $request->string('reason')->toString(),
            ])->save();

            return $this->resource($record, $actor);
        });

        return ApiResponse::success(data: $resource);
    }

    public function reactivate(Request $request, Company $company, string $technician): JsonResponse
    {
        $resource = DB::transaction(function () use ($request, $company, $technician): TechnicianProfileResource {
            $locked = TechnicianAccess::lockCompany($company);
            $actor = $this->administrator($request, $locked);
            $record = TechnicianAccess::record($locked, $actor, $technician);
            $membership = $record->membership;
            abort_if($record->isActive(), 409, 'This technician profile is already active.');
            abort_unless($membership instanceof CompanyMembership && TechnicianAccess::eligibleMembership($membership),
                409, 'Restore the verified active technician membership before reactivation.');

            $record->forceFill([
                'status' => TechnicianStatus::Active,
                'deactivated_at' => null,
                'deactivated_by' => null,
                'deactivation_reason' => null,
            ])->save();

            return $this->resource($record, $actor);
        });

        return ApiResponse::success(data: $resource);
    }

    private function administrator(Request $request, Company $company): CompanyMembership
    {
        $actor = TechnicianAccess::membership($request, $company);
        abort_unless(TechnicianAccess::administrator($actor), 403);

        return $actor;
    }

    private function resource(TechnicianProfile $record, CompanyMembership $actor): TechnicianProfileResource
    {
        return new TechnicianProfileResource($record->refresh()->load(['membership.user', 'membership.roles'])->loadCount('workingHours'), $actor);
    }
}
