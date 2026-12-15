<?php

declare(strict_types=1);

namespace App\Modules\Customers\Support;

use App\Modules\Companies\Enums\CompanyRole;
use App\Modules\Companies\Models\Company;
use App\Modules\Companies\Support\CompanyAccess;
use App\Modules\Customers\Models\Customer;
use App\Modules\Customers\Models\CustomerAddress;
use Illuminate\Http\Request;

final class CustomerAccess
{
    public static function authorize(Request $request, Company $company, bool $administratorOnly = false): void
    {
        $user = CompanyAccess::verifiedUser($request);
        $membership = CompanyAccess::activeMembership($user, $company);

        $roles = $administratorOnly
            ? [CompanyRole::CompanyAdmin->value]
            : [CompanyRole::CompanyAdmin->value, CompanyRole::Dispatcher->value];

        abort_unless($membership->roles()->whereIn('role', $roles)->exists(), 403);
    }

    /**
     * All writes use the same company-row lock as membership changes and
     * suspension. Call from inside a database transaction.
     */
    public static function lockCompany(Request $request, Company $company, bool $administratorOnly = false): Company
    {
        $locked = Company::query()->whereKey($company->getKey())->lockForUpdate()->firstOrFail();

        self::authorize($request, $locked, $administratorOnly);

        return $locked;
    }

    public static function customer(Company $company, string $publicId, bool $lock = false): Customer
    {
        $query = Customer::query()
            ->where('company_id', $company->getKey())
            ->where('public_id', $publicId);

        if ($lock) {
            $query->lockForUpdate();
        }

        return $query->firstOrFail();
    }

    public static function address(Customer $customer, string $publicId, bool $lock = false): CustomerAddress
    {
        $query = $customer->addresses()
            ->where('company_id', $customer->company_id)
            ->where('public_id', $publicId);

        if ($lock) {
            $query->lockForUpdate();
        }

        return $query->firstOrFail();
    }

    public static function requireActiveCustomer(Customer $customer): void
    {
        abort_if($customer->isArchived(), 409, 'Restore the customer before making changes.');
    }
}
