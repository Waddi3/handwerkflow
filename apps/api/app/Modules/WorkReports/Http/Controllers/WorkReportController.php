<?php

declare(strict_types=1);

namespace App\Modules\WorkReports\Http\Controllers;

use App\Modules\Companies\Models\Company;
use App\Modules\Companies\Models\CompanyMembership;
use App\Modules\Companies\Support\CompanyAccess;
use App\Modules\WorkOrders\Support\WorkOrderAccess;
use App\Modules\WorkReports\Actions\WorkReportWorkflow;
use App\Modules\WorkReports\Enums\WorkReportStatus;
use App\Modules\WorkReports\Http\Resources\WorkReportResource;
use App\Modules\WorkReports\Models\WorkReport;
use App\Modules\WorkReports\Support\WorkReportAccess;
use App\Shared\Http\Responses\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class WorkReportController
{
    public function index(Request $request, Company $company): JsonResponse
    {
        $actor = CompanyAccess::operationalMembership($request, $company);
        $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', Rule::enum(WorkReportStatus::class)],
            'scope' => ['nullable', Rule::in(['all', 'mine'])],
            'work_order_id' => ['nullable', 'string', 'max:26'],
            'page' => ['sometimes', 'integer', 'min:1', 'max:100000'],
        ]);
        $query = WorkReportAccess::query($company, $actor, $request->string('scope')->toString() === 'mine')
            ->with(['workOrder.serviceRequest', 'technician.user', 'reviewer']);

        if ($request->filled('status')) {
            $query->where('status', $request->string('status')->toString());
        }
        if ($request->filled('work_order_id')) {
            $query->whereHas('workOrder', fn ($query) => $query->where('public_id', $request->string('work_order_id')->toString()));
        }
        $search = trim($request->string('search')->toString());
        if ($search !== '') {
            $like = '%'.addcslashes($search, '\\%_').'%';
            $query->where(fn ($query) => $query->whereRaw("concat_ws(' ', public_id, summary) ILIKE ?", [$like])
                ->orWhereHas('workOrder', fn ($query) => $query->whereRaw("concat_ws(' ', public_id, title) ILIKE ?", [$like])));
        }
        $records = $query->orderByDesc('id')->paginate(20);

        return ApiResponse::success(data: [
            'items' => $records->getCollection()->map(fn (WorkReport $record) => new WorkReportResource($record, $actor))->all(),
            'pagination' => [
                'current_page' => $records->currentPage(),
                'last_page' => $records->lastPage(),
                'per_page' => $records->perPage(),
                'total' => $records->total(),
            ],
        ]);
    }

    public function show(Request $request, Company $company, string $report): JsonResponse
    {
        $actor = CompanyAccess::operationalMembership($request, $company);

        return ApiResponse::success(data: $this->detail(WorkReportAccess::record($company, $actor, $report), $actor));
    }

    public function store(Request $request, Company $company): JsonResponse
    {
        $resource = DB::transaction(function () use ($request, $company): WorkReportResource {
            $locked = CompanyAccess::lockCompany($company);
            $actor = CompanyAccess::operationalMembership($request, $locked);
            abort_unless(CompanyAccess::technician($actor), 403);
            $request->validate(['work_order_id' => ['required', 'string', 'max:26']]);
            $order = WorkOrderAccess::record($locked, $actor, $request->string('work_order_id')->toString(), true);
            $record = WorkReportWorkflow::create($order, $actor, CompanyAccess::verifiedUser($request), $request);

            return $this->detail($record, $actor);
        });

        return ApiResponse::success(data: $resource, status: 201);
    }

    public function update(Request $request, Company $company, string $report): JsonResponse
    {
        $resource = DB::transaction(function () use ($request, $company, $report): WorkReportResource {
            $locked = CompanyAccess::lockCompany($company);
            $actor = CompanyAccess::operationalMembership($request, $locked);
            $record = WorkReportAccess::record($locked, $actor, $report, true);
            WorkReportWorkflow::update($record, $actor, CompanyAccess::verifiedUser($request), $request);

            return $this->detail($record, $actor);
        });

        return ApiResponse::success(data: $resource);
    }

    public function transition(Request $request, Company $company, string $report, string $action): JsonResponse
    {
        $resource = DB::transaction(function () use ($request, $company, $report, $action): WorkReportResource {
            $locked = CompanyAccess::lockCompany($company);
            $actor = CompanyAccess::operationalMembership($request, $locked);
            $record = WorkReportAccess::record($locked, $actor, $report, true);
            WorkReportWorkflow::transition($record, $actor, CompanyAccess::verifiedUser($request), $request, $action);

            return $this->detail($record, $actor);
        });

        return ApiResponse::success(data: $resource);
    }

    private function detail(WorkReport $record, CompanyMembership $actor): WorkReportResource
    {
        return new WorkReportResource($record->refresh()->load([
            'workOrder.serviceRequest', 'technician.user', 'reviewer', 'events.actor',
        ]), $actor);
    }
}
