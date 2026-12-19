<?php

declare(strict_types=1);

namespace App\Modules\WorkOrders\Http\Controllers;

use App\Modules\Companies\Models\Company;
use App\Modules\Companies\Models\CompanyMembership;
use App\Modules\Companies\Support\CompanyAccess;
use App\Modules\Customers\Models\Customer;
use App\Modules\Customers\Models\CustomerAddress;
use App\Modules\ServiceRequests\Enums\ServiceRequestStatus;
use App\Modules\ServiceRequests\Support\ServiceRequestAccess;
use App\Modules\WorkOrders\Actions\WorkOrderWorkflow;
use App\Modules\WorkOrders\Enums\WorkOrderStatus;
use App\Modules\WorkOrders\Http\Resources\WorkOrderResource;
use App\Modules\WorkOrders\Models\WorkOrder;
use App\Modules\WorkOrders\Support\WorkOrderAccess;
use App\Shared\Http\Responses\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class WorkOrderController
{
    public function index(Request $request, Company $company): JsonResponse
    {
        $membership = CompanyAccess::operationalMembership($request, $company);
        $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', Rule::enum(WorkOrderStatus::class)],
            'service_request_id' => ['nullable', 'string', 'max:26'],
            'scope' => ['nullable', Rule::in(['all', 'mine'])],
            'page' => ['sometimes', 'integer', 'min:1', 'max:100000'],
        ]);

        $query = WorkOrderAccess::query($company, $membership)->with(['serviceRequest', 'assignedMembership.user']);

        if ($request->string('scope')->toString() === 'mine') {
            $query->where('assigned_membership_id', $membership->getKey());
        }

        if ($request->filled('status')) {
            $query->where('status', $request->string('status')->toString());
        }

        if ($request->filled('service_request_id')) {
            $query->whereHas('serviceRequest', fn ($query) => $query->where('public_id', $request->string('service_request_id')->toString()));
        }

        $search = trim($request->string('search')->toString());

        if ($search !== '') {
            $query->whereRaw("concat_ws(' ', public_id, title, contact_name, city) ILIKE ?", ['%'.addcslashes($search, '\\%_').'%']);
        }

        $records = $query->orderByDesc('id')->paginate(20);

        return ApiResponse::success(data: [
            'items' => $records->getCollection()->map(fn (WorkOrder $record) => new WorkOrderResource($record, $membership))->all(),
            'pagination' => [
                'current_page' => $records->currentPage(),
                'last_page' => $records->lastPage(),
                'per_page' => $records->perPage(),
                'total' => $records->total(),
            ],
        ]);
    }

    public function technicians(Request $request, Company $company): JsonResponse
    {
        CompanyAccess::operationalMembership($request, $company, managerOnly: true);
        $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'page' => ['sometimes', 'integer', 'min:1', 'max:100000'],
        ]);

        $query = WorkOrderAccess::eligibleTechnicians($company)->with('user');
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
            ])->all(),
            'pagination' => [
                'current_page' => $records->currentPage(),
                'last_page' => $records->lastPage(),
                'per_page' => $records->perPage(),
                'total' => $records->total(),
            ],
        ]);
    }

    public function show(Request $request, Company $company, string $workOrder): JsonResponse
    {
        $membership = CompanyAccess::operationalMembership($request, $company);

        return ApiResponse::success(data: $this->detail(WorkOrderAccess::record($company, $membership, $workOrder), $membership));
    }

    public function store(Request $request, Company $company): JsonResponse
    {
        $resource = DB::transaction(function () use ($request, $company): WorkOrderResource {
            $locked = CompanyAccess::lockCompany($company);
            $membership = CompanyAccess::operationalMembership($request, $locked, managerOnly: true);
            $request->validate(['service_request_id' => ['required', 'string', 'max:26']]);
            $fields = $this->fields($request);
            $parent = ServiceRequestAccess::record($locked, $request->string('service_request_id')->toString(), true);
            abort_unless(in_array($parent->status, [ServiceRequestStatus::Accepted, ServiceRequestStatus::InProgress], true), 409, 'Accept the service request before creating work orders.');

            $customer = $parent->customer;
            $address = $parent->customerAddress;
            abort_unless($customer instanceof Customer && ! $customer->isArchived()
                && $address instanceof CustomerAddress && ! $address->isArchived(), 409, 'An active customer and service location are required.');

            $actor = CompanyAccess::verifiedUser($request);
            $record = new WorkOrder;
            $record->forceFill([
                ...$fields,
                'company_id' => $locked->getKey(),
                'service_request_id' => $parent->getKey(),
                'created_by' => $actor->getKey(),
                'assigned_membership_id' => null,
                'held_from_status' => null,
                'contact_name' => $customer->displayName(),
                'email' => $customer->email,
                'phone' => $customer->phone,
                'street' => $address->street,
                'house_number' => $address->house_number,
                'postal_code' => $address->postal_code,
                'city' => $address->city,
                'country_code' => $address->country_code,
            ])->save();
            WorkOrderWorkflow::created($record, $actor);

            return $this->detail($record, $membership);
        });

        return ApiResponse::success(data: $resource, status: 201);
    }

    public function update(Request $request, Company $company, string $workOrder): JsonResponse
    {
        $resource = DB::transaction(function () use ($request, $company, $workOrder): WorkOrderResource {
            $locked = CompanyAccess::lockCompany($company);
            $membership = CompanyAccess::operationalMembership($request, $locked, managerOnly: true);
            $record = WorkOrderAccess::record($locked, $membership, $workOrder, true);
            abort_unless(WorkOrderAccess::editable($record, $membership), 409, 'This work order cannot be edited.');

            $record->forceFill($this->fields($request))->save();

            return $this->detail($record, $membership);
        });

        return ApiResponse::success(data: $resource);
    }

    public function assign(Request $request, Company $company, string $workOrder): JsonResponse
    {
        $resource = DB::transaction(function () use ($request, $company, $workOrder): WorkOrderResource {
            $locked = CompanyAccess::lockCompany($company);
            $membership = CompanyAccess::operationalMembership($request, $locked, managerOnly: true);
            $record = WorkOrderAccess::record($locked, $membership, $workOrder, true);
            abort_unless(WorkOrderAccess::assignable($record, $membership), 409, 'This work order cannot be assigned or reassigned.');

            $request->validate([
                'membership_id' => ['required', 'string', 'max:26'],
                'reason' => [$record->assigned_membership_id === null ? 'nullable' : 'required', 'string', 'max:2000'],
            ]);

            $assignee = WorkOrderAccess::eligibleTechnicians($locked)
                ->where('public_id', $request->string('membership_id')->toString())->firstOrFail();

            WorkOrderWorkflow::assigned($record, CompanyAccess::verifiedUser($request), $assignee,
                $request->filled('reason') ? $request->string('reason')->toString() : null);

            return $this->detail($record, $membership);
        });

        return ApiResponse::success(data: $resource);
    }

    public function transition(Request $request, Company $company, string $workOrder, string $action): JsonResponse
    {
        $resource = DB::transaction(function () use ($request, $company, $workOrder, $action): WorkOrderResource {
            $locked = CompanyAccess::lockCompany($company);
            $membership = CompanyAccess::operationalMembership($request, $locked);
            $record = WorkOrderAccess::record($locked, $membership, $workOrder, true);

            WorkOrderWorkflow::transition($record, $membership, CompanyAccess::verifiedUser($request), $request, $action);

            return $this->detail($record, $membership);
        });

        return ApiResponse::success(data: $resource);
    }

    /** @return array<string, mixed> */
    private function fields(Request $request): array
    {
        return $request->validate([
            'title' => ['required', 'string', 'max:200'],
            'description' => ['required', 'string', 'max:5000'],
        ]);
    }

    private function detail(WorkOrder $record, CompanyMembership $membership): WorkOrderResource
    {
        return new WorkOrderResource($record->refresh()->load([
            'serviceRequest', 'assignedMembership.user', 'events.actor', 'events.previousMembership', 'events.assignedMembership',
        ]), $membership);
    }
}
