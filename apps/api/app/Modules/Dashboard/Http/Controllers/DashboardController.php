<?php

declare(strict_types=1);

namespace App\Modules\Dashboard\Http\Controllers;

use App\Modules\Companies\Models\Company;
use App\Modules\Companies\Support\CompanyAccess;
use App\Modules\Dashboard\Support\PlatformDashboard;
use App\Modules\Dashboard\Support\WorkspaceDashboard;
use App\Modules\WorkOrders\Support\WorkOrderAccess;
use App\Shared\Http\Responses\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class DashboardController
{
    public function platform(Request $request): JsonResponse
    {
        CompanyAccess::platformAdministrator($request);

        return ApiResponse::success(data: PlatformDashboard::build());
    }

    public function workspace(Request $request, Company $company): JsonResponse
    {
        $actor = WorkOrderAccess::membership($request, $company);
        $request->validate(['scope' => ['sometimes', 'required', Rule::in(['company', 'mine'])]]);
        $scope = $request->string('scope')->toString();
        $mine = $scope === 'mine' || ($scope === '' && ! WorkOrderAccess::manager($actor));

        abort_unless($mine ? WorkOrderAccess::technician($actor) : WorkOrderAccess::manager($actor), 403);

        return ApiResponse::success(data: WorkspaceDashboard::build($company, $actor, $mine));
    }
}
