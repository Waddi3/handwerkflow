<?php

declare(strict_types=1);

namespace App\Modules\Companies\Http\Controllers;

use App\Modules\Companies\Enums\CompanyStatus;
use App\Modules\Companies\Http\Resources\WorkspaceResource;
use App\Modules\Companies\Models\Company;
use App\Modules\Companies\Support\CompanyAccess;
use App\Shared\Http\Responses\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class WorkspaceController
{
    public function index(Request $request): JsonResponse
    {
        $user = CompanyAccess::verifiedUser($request);

        $memberships = $user->activeMemberships()
            ->whereHas('company', fn ($query) => $query->where('status', CompanyStatus::Active->value))
            ->with(['company', 'roles'])
            ->orderBy('id')
            ->paginate(50);

        return ApiResponse::success(data: [
            'items' => WorkspaceResource::collection($memberships->getCollection()),
            'pagination' => [
                'current_page' => $memberships->currentPage(),
                'last_page' => $memberships->lastPage(),
                'per_page' => $memberships->perPage(),
                'total' => $memberships->total(),
            ],
        ]);
    }

    public function show(Request $request, Company $company): JsonResponse
    {
        $user = CompanyAccess::verifiedUser($request);
        $membership = CompanyAccess::activeMembership($user, $company);

        return ApiResponse::success(
            data: new WorkspaceResource($membership->load(['company', 'roles'])),
        );
    }
}
