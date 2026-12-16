<?php

declare(strict_types=1);

namespace App\Modules\ServiceRequests\Http\Controllers;

use App\Modules\Companies\Models\Company;
use App\Modules\Companies\Support\CompanyAccess;
use App\Modules\ServiceRequests\Actions\ServiceRequestWorkflow;
use App\Modules\ServiceRequests\Enums\ServiceRequestStatus;
use App\Modules\ServiceRequests\Http\Resources\ServiceRequestResource;
use App\Modules\ServiceRequests\Models\ServiceRequest;
use App\Modules\ServiceRequests\Support\ServiceRequestAccess;
use App\Modules\ServiceRequests\Support\ServiceRequestInput;
use App\Modules\WorkOrders\Enums\WorkOrderStatus;
use App\Shared\Http\Responses\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class ServiceRequestController
{
    public function index(Request $request, Company $company): JsonResponse
    {
        ServiceRequestAccess::authorize($request, $company);
        $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', Rule::enum(ServiceRequestStatus::class)],
            'source' => ['nullable', Rule::in(['internal', 'public'])],
            'page' => ['sometimes', 'integer', 'min:1', 'max:100000'],
        ]);

        $query = ServiceRequest::query()->where('company_id', $company->getKey())->with(['customer', 'customerAddress'])->withExists([
            'workOrders as has_running_work_orders' => fn ($query) => $query->where('status', WorkOrderStatus::InProgress->value),
            'workOrders as has_non_cancelled_work_orders' => fn ($query) => $query->where('status', '!=', WorkOrderStatus::Cancelled->value),
            'workOrders as has_completed_work_orders' => fn ($query) => $query->where('status', WorkOrderStatus::Completed->value),
            'workOrders as has_unfinished_work_orders' => fn ($query) => $query->whereNotIn('status', [WorkOrderStatus::Completed->value, WorkOrderStatus::Cancelled->value]),
        ]);

        if ($request->filled('status')) {
            $query->where('status', $request->string('status')->toString());
        }

        if ($request->filled('source')) {
            $query->where('source', $request->string('source')->toString());
        }

        $search = trim($request->string('search')->toString());

        if ($search !== '') {
            $query->whereRaw(
                "concat_ws(' ', public_id, subject, contact_name, email) ILIKE ?",
                ['%'.addcslashes($search, '\\%_').'%'],
            );
        }

        $records = $query->orderByDesc('id')->paginate(20);

        return ApiResponse::success(data: [
            'items' => ServiceRequestResource::collection($records->getCollection()),
            'pagination' => [
                'current_page' => $records->currentPage(),
                'last_page' => $records->lastPage(),
                'per_page' => $records->perPage(),
                'total' => $records->total(),
            ],
        ]);
    }

    public function store(Request $request, Company $company): JsonResponse
    {
        $record = DB::transaction(function () use ($request, $company): ServiceRequest {
            $locked = ServiceRequestAccess::lockCompany($request, $company);
            $actor = CompanyAccess::verifiedUser($request);
            $record = new ServiceRequest;
            $record->forceFill([
                ...ServiceRequestInput::internal($request, $locked, snapshot: true),
                'company_id' => $locked->getKey(),
                'created_by' => $actor->getKey(),
                'source' => 'internal',
                'status' => ServiceRequestStatus::NewRequest,
            ])->save();
            ServiceRequestWorkflow::created($record, $actor);

            return $this->detail($record);
        });

        return ApiResponse::success(data: new ServiceRequestResource($record), status: 201);
    }

    public function show(Request $request, Company $company, string $serviceRequest): JsonResponse
    {
        ServiceRequestAccess::authorize($request, $company);

        return ApiResponse::success(data: new ServiceRequestResource($this->detail(ServiceRequestAccess::record($company, $serviceRequest))));
    }

    public function update(Request $request, Company $company, string $serviceRequest): JsonResponse
    {
        $record = DB::transaction(function () use ($request, $company, $serviceRequest): ServiceRequest {
            $locked = ServiceRequestAccess::lockCompany($request, $company);
            $record = ServiceRequestAccess::record($locked, $serviceRequest, true);
            abort_unless($record->status->isEditable(), 409, 'This request cannot be edited in its current state.');

            $record->forceFill(ServiceRequestInput::internal($request, $locked, snapshot: $record->source === 'internal'))->save();

            return $this->detail($record);
        });

        return ApiResponse::success(data: new ServiceRequestResource($record));
    }

    public function transition(Request $request, Company $company, string $serviceRequest, string $action): JsonResponse
    {
        $record = DB::transaction(function () use ($request, $company, $serviceRequest, $action): ServiceRequest {
            $locked = ServiceRequestAccess::lockCompany($request, $company);
            $record = ServiceRequestAccess::record($locked, $serviceRequest, true);
            ServiceRequestWorkflow::transition($record, CompanyAccess::verifiedUser($request), $request, $action);

            return $this->detail($record);
        });

        return ApiResponse::success(data: new ServiceRequestResource($record));
    }

    private function detail(ServiceRequest $record): ServiceRequest
    {
        return $record->refresh()->load(['customer', 'customerAddress', 'statusEvents.actor'])->loadExists([
            'workOrders as has_running_work_orders' => fn ($query) => $query->where('status', WorkOrderStatus::InProgress->value),
            'workOrders as has_non_cancelled_work_orders' => fn ($query) => $query->where('status', '!=', WorkOrderStatus::Cancelled->value),
            'workOrders as has_completed_work_orders' => fn ($query) => $query->where('status', WorkOrderStatus::Completed->value),
            'workOrders as has_unfinished_work_orders' => fn ($query) => $query->whereNotIn('status', [WorkOrderStatus::Completed->value, WorkOrderStatus::Cancelled->value]),
        ]);
    }
}
