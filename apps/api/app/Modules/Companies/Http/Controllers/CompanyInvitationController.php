<?php

declare(strict_types=1);

namespace App\Modules\Companies\Http\Controllers;

use App\Models\User;
use App\Modules\Companies\Actions\CompanyInvitationAction;
use App\Modules\Companies\Enums\CompanyRole;
use App\Modules\Companies\Http\Resources\CompanyInvitationResource;
use App\Modules\Companies\Http\Resources\WorkspaceResource;
use App\Modules\Companies\Models\Company;
use App\Modules\Companies\Models\CompanyInvitation;
use App\Modules\Companies\Support\CompanyAccess;
use App\Modules\Companies\Support\IssuedInvitation;
use App\Shared\Http\Responses\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class CompanyInvitationController
{
    public function index(Request $request, Company $company): JsonResponse
    {
        $initial = $this->initialScope($request);
        $this->authorizeScope($request, $company, $initial);

        $invitations = CompanyInvitation::query()
            ->where('company_id', $company->getKey())
            ->where('is_initial_admin', $initial)
            ->orderByDesc('id')
            ->paginate(20);

        return ApiResponse::success(data: [
            'items' => CompanyInvitationResource::collection($invitations->getCollection()),
            'pagination' => [
                'current_page' => $invitations->currentPage(),
                'last_page' => $invitations->lastPage(),
                'per_page' => $invitations->perPage(),
                'total' => $invitations->total(),
            ],
        ]);
    }

    public function store(Request $request, Company $company, CompanyInvitationAction $action): JsonResponse
    {
        $initial = $this->initialScope($request);

        $issued = DB::transaction(function () use ($request, $company, $action, $initial): IssuedInvitation {
            $locked = Company::query()->whereKey($company->getKey())->lockForUpdate()->firstOrFail();
            $actor = $this->authorizeScope($request, $locked, $initial);

            $request->validate([
                'email' => ['required', 'string', 'email', 'max:255'],
                'roles' => $initial ? ['prohibited'] : ['required', 'array', 'list', 'min:1', 'max:3'],
                'roles.*' => ['required', 'string', 'distinct', Rule::enum(CompanyRole::class)],
            ]);

            /** @var list<string> $roles */
            $roles = $initial
                ? [CompanyRole::CompanyAdmin->value]
                : $request->input('roles');

            return $action->issue(
                $locked,
                $actor,
                $request->string('email')->toString(),
                $roles,
                $initial,
            );
        });

        return ApiResponse::success(
            data: new CompanyInvitationResource($action->notify($company, $issued)),
            status: 201,
        );
    }

    public function resend(
        Request $request,
        Company $company,
        string $invitation,
        CompanyInvitationAction $action,
    ): JsonResponse {
        $initial = $this->initialScope($request);

        $issued = DB::transaction(function () use ($request, $company, $invitation, $action, $initial): IssuedInvitation {
            $locked = Company::query()->whereKey($company->getKey())->lockForUpdate()->firstOrFail();
            $this->authorizeScope($request, $locked, $initial);

            return $action->resend(
                $locked,
                $this->lockInvitation($locked, $invitation, $initial),
            );
        });

        return ApiResponse::success(
            data: new CompanyInvitationResource($action->notify($company, $issued)),
        );
    }

    public function revoke(
        Request $request,
        Company $company,
        string $invitation,
        CompanyInvitationAction $action,
    ): JsonResponse {
        $initial = $this->initialScope($request);

        $updated = DB::transaction(function () use ($request, $company, $invitation, $action, $initial): CompanyInvitation {
            $locked = Company::query()->whereKey($company->getKey())->lockForUpdate()->firstOrFail();
            $this->authorizeScope($request, $locked, $initial);
            $model = $this->lockInvitation($locked, $invitation, $initial);

            $action->revoke($model);

            return $model;
        });

        return ApiResponse::success(data: new CompanyInvitationResource($updated));
    }

    public function accept(Request $request, CompanyInvitationAction $action): JsonResponse
    {
        $user = CompanyAccess::verifiedUser($request);

        $request->validate([
            'token' => ['required', 'string', 'regex:/^[a-f0-9]{64}$/'],
        ]);

        $membership = $action->accept($user, $request->string('token')->toString());

        return ApiResponse::success(
            data: new WorkspaceResource($membership),
            status: 201,
        );
    }

    private function initialScope(Request $request): bool
    {
        return $request->routeIs('api.v1.platform.companies.invitations.*');
    }

    private function authorizeScope(Request $request, Company $company, bool $initial): User
    {
        if ($initial) {
            return CompanyAccess::platformAdministrator($request);
        }

        $user = CompanyAccess::verifiedUser($request);
        CompanyAccess::companyAdministrator($user, $company);

        return $user;
    }

    private function lockInvitation(Company $company, string $id, bool $initial): CompanyInvitation
    {
        return CompanyInvitation::query()
            ->where('company_id', $company->getKey())
            ->where('is_initial_admin', $initial)
            ->where('public_id', $id)
            ->lockForUpdate()
            ->firstOrFail();
    }
}
