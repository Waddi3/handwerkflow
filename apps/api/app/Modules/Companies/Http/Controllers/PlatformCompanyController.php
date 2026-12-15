<?php

declare(strict_types=1);

namespace App\Modules\Companies\Http\Controllers;

use App\Modules\Companies\Actions\CompanyInvitationAction;
use App\Modules\Companies\Enums\CompanyRole;
use App\Modules\Companies\Enums\CompanyStatus;
use App\Modules\Companies\Http\Requests\CompanyProfileRequest;
use App\Modules\Companies\Http\Resources\CompanyInvitationResource;
use App\Modules\Companies\Http\Resources\CompanyResource;
use App\Modules\Companies\Models\Company;
use App\Modules\Companies\Support\CompanyAccess;
use App\Modules\Companies\Support\IssuedInvitation;
use App\Shared\Http\Responses\ApiResponse;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PlatformCompanyController
{
    public function index(Request $request): JsonResponse
    {
        CompanyAccess::platformAdministrator($request);

        $companies = Company::query()->orderByDesc('id')->paginate(20);

        return ApiResponse::success(data: [
            'items' => CompanyResource::collection($companies->getCollection()),
            'pagination' => [
                'current_page' => $companies->currentPage(),
                'last_page' => $companies->lastPage(),
                'per_page' => $companies->perPage(),
                'total' => $companies->total(),
            ],
        ]);
    }

    public function store(CompanyProfileRequest $request, CompanyInvitationAction $action): JsonResponse
    {
        $actor = CompanyAccess::platformAdministrator($request);

        try {
            /** @var array{Company, IssuedInvitation} $result */
            $result = DB::transaction(function () use ($request, $actor, $action): array {
                $company = Company::query()->create(
                    $request->safe()->except(['initial_admin_email']),
                );

                $issued = $action->issue(
                    $company,
                    $actor,
                    $request->string('initial_admin_email')->toString(),
                    [CompanyRole::CompanyAdmin->value],
                    initialAdmin: true,
                );

                return [$company, $issued];
            });
        } catch (UniqueConstraintViolationException) {
            abort(409, 'A company or invitation already exists.');
        }

        [$company, $issued] = $result;
        $invitation = $action->notify($company, $issued);

        return ApiResponse::success(
            data: [
                'company' => new CompanyResource($company),
                'invitation' => new CompanyInvitationResource($invitation),
            ],
            status: 201,
        );
    }

    public function show(Request $request, Company $company): JsonResponse
    {
        CompanyAccess::platformAdministrator($request);

        return ApiResponse::success(data: new CompanyResource($company));
    }

    public function update(CompanyProfileRequest $request, Company $company): JsonResponse
    {
        CompanyAccess::platformAdministrator($request);

        $company->update($request->safe()->except(['slug', 'initial_admin_email']));

        return ApiResponse::success(data: new CompanyResource($company->refresh()));
    }

    public function suspend(Request $request, Company $company): JsonResponse
    {
        $actor = CompanyAccess::platformAdministrator($request);

        $request->validate(['reason' => ['required', 'string', 'max:1000']]);

        $updated = DB::transaction(function () use ($company, $request, $actor): Company {
            $locked = Company::query()->whereKey($company->getKey())->lockForUpdate()->firstOrFail();

            abort_unless($locked->isActive(), 409);

            $locked->forceFill([
                'status' => CompanyStatus::Suspended,
                'suspension_reason' => $request->string('reason')->toString(),
                'suspended_at' => now(),
                'suspended_by' => $actor->getKey(),
            ])->save();

            return $locked;
        });

        return ApiResponse::success(data: new CompanyResource($updated));
    }

    public function reactivate(Request $request, Company $company): JsonResponse
    {
        CompanyAccess::platformAdministrator($request);

        $updated = DB::transaction(function () use ($company): Company {
            $locked = Company::query()->whereKey($company->getKey())->lockForUpdate()->firstOrFail();

            abort_unless($locked->isSuspended(), 409);

            // Preserve the latest recorded suspension details; a full audit log
            // is a separate future capability.
            $locked->forceFill(['status' => CompanyStatus::Active])->save();

            return $locked;
        });

        return ApiResponse::success(data: new CompanyResource($updated));
    }
}
