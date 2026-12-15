<?php

declare(strict_types=1);

namespace App\Modules\Customers\Http\Controllers;

use App\Modules\Companies\Models\Company;
use App\Modules\Customers\Http\Resources\CustomerAddressResource;
use App\Modules\Customers\Models\CustomerAddress;
use App\Modules\Customers\Support\CustomerAccess;
use App\Modules\Customers\Support\CustomerInput;
use App\Shared\Http\Responses\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class CustomerAddressController
{
    public function index(Request $request, Company $company, string $customer): JsonResponse
    {
        CustomerAccess::authorize($request, $company);
        $model = CustomerAccess::customer($company, $customer);

        $request->validate([
            'status' => ['sometimes', 'required', Rule::in(['active', 'archived', 'all'])],
            'page' => ['sometimes', 'integer', 'min:1', 'max:100000'],
        ]);

        $query = $model->addresses()->where('company_id', $company->getKey());
        $status = $request->string('status', 'active')->toString();

        if ($status === 'active') {
            $query->whereNull('archived_at');
        } elseif ($status === 'archived') {
            $query->whereNotNull('archived_at');
        }

        $addresses = $query->orderByDesc('id')->paginate(20);

        return ApiResponse::success(data: [
            'items' => CustomerAddressResource::collection($addresses->getCollection()),
            'pagination' => [
                'current_page' => $addresses->currentPage(),
                'last_page' => $addresses->lastPage(),
                'per_page' => $addresses->perPage(),
                'total' => $addresses->total(),
            ],
        ]);
    }

    public function store(Request $request, Company $company, string $customer): JsonResponse
    {
        $address = DB::transaction(function () use ($request, $company, $customer): CustomerAddress {
            $locked = CustomerAccess::lockCompany($request, $company);
            $parent = CustomerAccess::customer($locked, $customer, true);
            CustomerAccess::requireActiveCustomer($parent);

            $address = new CustomerAddress;
            $address->forceFill([
                ...CustomerInput::address($request),
                'company_id' => $locked->getKey(),
                'customer_id' => $parent->getKey(),
            ])->save();

            return $address->refresh();
        });

        return ApiResponse::success(data: new CustomerAddressResource($address), status: 201);
    }

    public function show(Request $request, Company $company, string $customer, string $address): JsonResponse
    {
        CustomerAccess::authorize($request, $company);
        $parent = CustomerAccess::customer($company, $customer);

        return ApiResponse::success(data: new CustomerAddressResource(CustomerAccess::address($parent, $address)));
    }

    public function update(Request $request, Company $company, string $customer, string $address): JsonResponse
    {
        $updated = DB::transaction(function () use ($request, $company, $customer, $address): CustomerAddress {
            $locked = CustomerAccess::lockCompany($request, $company);
            $parent = CustomerAccess::customer($locked, $customer, true);
            $model = CustomerAccess::address($parent, $address, true);
            CustomerAccess::requireActiveCustomer($parent);
            abort_if($model->isArchived(), 409, 'Restore the service address before editing it.');

            $model->forceFill(CustomerInput::address($request))->save();

            return $model->refresh();
        });

        return ApiResponse::success(data: new CustomerAddressResource($updated));
    }

    public function archive(Request $request, Company $company, string $customer, string $address): JsonResponse
    {
        return $this->changeArchiveState($request, $company, $customer, $address, true);
    }

    public function restore(Request $request, Company $company, string $customer, string $address): JsonResponse
    {
        return $this->changeArchiveState($request, $company, $customer, $address, false);
    }

    private function changeArchiveState(Request $request, Company $company, string $customer, string $address, bool $archive): JsonResponse
    {
        $updated = DB::transaction(function () use ($request, $company, $customer, $address, $archive): CustomerAddress {
            $locked = CustomerAccess::lockCompany($request, $company, administratorOnly: true);
            $parent = CustomerAccess::customer($locked, $customer, true);
            $model = CustomerAccess::address($parent, $address, true);
            CustomerAccess::requireActiveCustomer($parent);

            if ($model->isArchived() !== $archive) {
                $model->forceFill(['archived_at' => $archive ? now() : null])->save();
            }

            return $model->refresh();
        });

        return ApiResponse::success(data: new CustomerAddressResource($updated));
    }
}
