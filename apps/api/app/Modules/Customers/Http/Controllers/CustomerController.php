<?php

declare(strict_types=1);

namespace App\Modules\Customers\Http\Controllers;

use App\Modules\Companies\Models\Company;
use App\Modules\Customers\Enums\CustomerType;
use App\Modules\Customers\Http\Resources\CustomerResource;
use App\Modules\Customers\Models\Customer;
use App\Modules\Customers\Support\CustomerAccess;
use App\Modules\Customers\Support\CustomerInput;
use App\Shared\Http\Responses\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class CustomerController
{
    public function index(Request $request, Company $company): JsonResponse
    {
        CustomerAccess::authorize($request, $company);

        $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'status' => ['sometimes', 'required', Rule::in(['active', 'archived', 'all'])],
            'type' => ['nullable', Rule::enum(CustomerType::class)],
            'page' => ['sometimes', 'integer', 'min:1', 'max:100000'],
        ]);

        $query = Customer::query()->where('company_id', $company->getKey());
        $status = $request->string('status', 'active')->toString();

        if ($status === 'active') {
            $query->whereNull('archived_at');
        } elseif ($status === 'archived') {
            $query->whereNotNull('archived_at');
        }

        if ($request->filled('type')) {
            $query->where('type', $request->string('type')->toString());
        }

        $search = trim($request->string('search')->toString());

        if ($search !== '') {
            $pattern = '%'.addcslashes($search, '\\%_').'%';
            $query->whereRaw(
                "concat_ws(' ', first_name, last_name, business_name, email, phone) ILIKE ?",
                [$pattern],
            );
        }

        $customers = $query->orderByDesc('id')->paginate(20);

        return ApiResponse::success(data: [
            'items' => CustomerResource::collection($customers->getCollection()),
            'pagination' => [
                'current_page' => $customers->currentPage(),
                'last_page' => $customers->lastPage(),
                'per_page' => $customers->perPage(),
                'total' => $customers->total(),
            ],
        ]);
    }

    public function store(Request $request, Company $company): JsonResponse
    {
        $customer = DB::transaction(function () use ($request, $company): Customer {
            $locked = CustomerAccess::lockCompany($request, $company);
            $profile = CustomerInput::profile($request);

            $customer = new Customer;
            $customer->forceFill([
                ...$profile,
                'company_id' => $locked->getKey(),
            ])->save();

            return $customer->refresh();
        });

        return ApiResponse::success(data: new CustomerResource($customer), status: 201);
    }

    public function show(Request $request, Company $company, string $customer): JsonResponse
    {
        CustomerAccess::authorize($request, $company);

        return ApiResponse::success(data: new CustomerResource(CustomerAccess::customer($company, $customer)));
    }

    public function update(Request $request, Company $company, string $customer): JsonResponse
    {
        $updated = DB::transaction(function () use ($request, $company, $customer): Customer {
            $locked = CustomerAccess::lockCompany($request, $company);
            $model = CustomerAccess::customer($locked, $customer, true);
            CustomerAccess::requireActiveCustomer($model);

            $model->forceFill(CustomerInput::profile($request))->save();

            return $model->refresh();
        });

        return ApiResponse::success(data: new CustomerResource($updated));
    }

    public function archive(Request $request, Company $company, string $customer): JsonResponse
    {
        return $this->changeArchiveState($request, $company, $customer, true);
    }

    public function restore(Request $request, Company $company, string $customer): JsonResponse
    {
        return $this->changeArchiveState($request, $company, $customer, false);
    }

    private function changeArchiveState(Request $request, Company $company, string $customer, bool $archive): JsonResponse
    {
        $updated = DB::transaction(function () use ($request, $company, $customer, $archive): Customer {
            $locked = CustomerAccess::lockCompany($request, $company, administratorOnly: true);
            $model = CustomerAccess::customer($locked, $customer, true);

            if ($model->isArchived() !== $archive) {
                $model->forceFill(['archived_at' => $archive ? now() : null])->save();
            }

            return $model->refresh();
        });

        return ApiResponse::success(data: new CustomerResource($updated));
    }
}
