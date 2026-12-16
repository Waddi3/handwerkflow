<?php

declare(strict_types=1);

namespace App\Modules\ServiceRequests\Support;

use App\Modules\Companies\Enums\CompanyRole;
use App\Modules\Companies\Models\Company;
use App\Modules\Companies\Support\CompanyAccess;
use App\Modules\ServiceRequests\Models\ServiceRequest;
use Illuminate\Http\Request;

final class ServiceRequestAccess
{
    public static function authorize(Request $request, Company $company): void
    {
        $membership = CompanyAccess::activeMembership(CompanyAccess::verifiedUser($request), $company);

        abort_unless($membership->roles()->whereIn('role', [
            CompanyRole::CompanyAdmin->value,
            CompanyRole::Dispatcher->value,
        ])->exists(), 403);
    }

    public static function lockCompany(Request $request, Company $company): Company
    {
        $locked = Company::query()->whereKey($company->getKey())->lockForUpdate()->firstOrFail();
        self::authorize($request, $locked);

        return $locked;
    }

    public static function record(Company $company, string $publicId, bool $lock = false): ServiceRequest
    {
        $query = ServiceRequest::query()->where('company_id', $company->getKey())->where('public_id', $publicId);

        if ($lock) {
            $query->lockForUpdate();
        }

        return $query->firstOrFail();
    }

    public static function publicCompany(string $slug, bool $lock = false): Company
    {
        $query = Company::query()->where('slug', $slug);

        if ($lock) {
            $query->lockForUpdate();
        }

        $company = $query->firstOrFail();
        abort_unless($company->isActive(), 404);

        return $company;
    }
}
