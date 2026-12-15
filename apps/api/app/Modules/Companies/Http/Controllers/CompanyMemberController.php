<?php

declare(strict_types=1);

namespace App\Modules\Companies\Http\Controllers;

use App\Modules\Companies\Actions\CompanyMemberAction;
use App\Modules\Companies\Enums\CompanyRole;
use App\Modules\Companies\Enums\MembershipStatus;
use App\Modules\Companies\Http\Resources\CompanyMemberResource;
use App\Modules\Companies\Models\Company;
use App\Modules\Companies\Models\CompanyMembership;
use App\Modules\Companies\Support\CompanyAccess;
use App\Shared\Http\Responses\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class CompanyMemberController
{
    public function index(Request $request, Company $company): JsonResponse
    {
        CompanyAccess::companyAdministrator(CompanyAccess::verifiedUser($request), $company);

        $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', Rule::enum(MembershipStatus::class)],
            'role' => ['nullable', Rule::enum(CompanyRole::class)],
            'page' => ['sometimes', 'integer', 'min:1', 'max:100000'],
        ]);

        $query = $company->memberships()->with(['user', 'roles']);

        $search = trim($request->string('search')->toString());

        if ($search !== '') {
            // Escaping LIKE metacharacters keeps this a literal substring search.
            $pattern = '%'.addcslashes($search, '\\%_').'%';

            $query->whereHas('user', fn ($user) => $user->whereRaw(
                "(concat_ws(' ', first_name, last_name) ILIKE ? OR email ILIKE ?)",
                [$pattern, $pattern],
            ));
        }

        if ($request->filled('status')) {
            $query->where('status', $request->string('status')->toString());
        }

        if ($request->filled('role')) {
            $query->whereHas('roles', fn ($roles) => $roles->where('role', $request->string('role')->toString()));
        }

        $members = $query->orderByDesc('id')->paginate(20);

        return ApiResponse::success(data: [
            'items' => CompanyMemberResource::collection($members->getCollection()),
            'pagination' => [
                'current_page' => $members->currentPage(),
                'last_page' => $members->lastPage(),
                'per_page' => $members->perPage(),
                'total' => $members->total(),
            ],
        ]);
    }

    public function show(Request $request, Company $company, string $membership): JsonResponse
    {
        CompanyAccess::companyAdministrator(CompanyAccess::verifiedUser($request), $company);

        $member = $company->memberships()
            ->where('public_id', $membership)
            ->with(['user', 'roles'])
            ->firstOrFail();

        return ApiResponse::success(data: new CompanyMemberResource($member));
    }

    public function updateRoles(
        Request $request,
        Company $company,
        string $membership,
        CompanyMemberAction $action,
    ): JsonResponse {
        $updated = DB::transaction(function () use ($request, $company, $membership, $action): CompanyMembership {
            $locked = $this->lockAuthorizedCompany($request, $company);
            $member = $this->lockMembership($locked, $membership);

            $request->validate([
                'roles' => ['required', 'array', 'list', 'min:1', 'max:3'],
                'roles.*' => ['required', 'string', 'distinct', Rule::enum(CompanyRole::class)],
            ]);

            /** @var list<string> $roles */
            $roles = $request->input('roles');

            return $action->updateRoles($locked, $member, $roles);
        });

        return ApiResponse::success(data: new CompanyMemberResource($updated));
    }

    public function deactivate(
        Request $request,
        Company $company,
        string $membership,
        CompanyMemberAction $action,
    ): JsonResponse {
        return $this->updateStatus($request, $company, $membership, $action, MembershipStatus::Inactive);
    }

    public function reactivate(
        Request $request,
        Company $company,
        string $membership,
        CompanyMemberAction $action,
    ): JsonResponse {
        return $this->updateStatus($request, $company, $membership, $action, MembershipStatus::Active);
    }

    private function updateStatus(
        Request $request,
        Company $company,
        string $membership,
        CompanyMemberAction $action,
        MembershipStatus $status,
    ): JsonResponse {
        $updated = DB::transaction(function () use ($request, $company, $membership, $action, $status): CompanyMembership {
            $locked = $this->lockAuthorizedCompany($request, $company);

            return $action->changeStatus($locked, $this->lockMembership($locked, $membership), $status);
        });

        return ApiResponse::success(data: new CompanyMemberResource($updated));
    }

    private function lockAuthorizedCompany(Request $request, Company $company): Company
    {
        // Same lock order as invitation acceptance and company suspension.
        $locked = Company::query()->whereKey($company->getKey())->lockForUpdate()->firstOrFail();

        // Rechecking under the lock prevents simultaneous admin revocations
        // from authorizing each other against stale membership information.
        CompanyAccess::companyAdministrator(CompanyAccess::verifiedUser($request), $locked);

        return $locked;
    }

    private function lockMembership(Company $company, string $membership): CompanyMembership
    {
        return $company->memberships()
            ->where('public_id', $membership)
            ->lockForUpdate()
            ->firstOrFail();
    }
}
