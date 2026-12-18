<?php

declare(strict_types=1);

namespace App\Modules\Companies\Http\Controllers;

use App\Models\User;
use App\Modules\Companies\Http\Resources\CompanySettingsResource;
use App\Modules\Companies\Models\Company;
use App\Modules\Companies\Support\CompanyAccess;
use App\Modules\Companies\Support\CompanyProfileInput;
use App\Shared\Http\Responses\ApiResponse;
use App\Shared\Http\Validation\SettingsInput;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CompanySettingsController
{
    public function show(Request $request, Company $company): JsonResponse
    {
        CompanyAccess::companyAdministrator(CompanyAccess::verifiedUser($request), $company);

        return ApiResponse::success(data: new CompanySettingsResource($company));
    }

    public function update(Request $request, Company $company): JsonResponse
    {
        $actor = CompanyAccess::verifiedUser($request);

        $updated = DB::transaction(function () use ($request, $company, $actor): Company {
            // Use the same company lock order as suspension and role changes.
            $locked = Company::query()->whereKey($company->getKey())->lockForUpdate()->firstOrFail();
            CompanyAccess::companyAdministrator($actor, $locked);

            $email = $request->input('email');
            if (is_string($email)) {
                $request->merge(['email' => User::normalizeEmail($email)]);
            }

            $country = $request->input('country_code');
            if (is_string($country)) {
                $request->merge(['country_code' => strtoupper($country)]);
            }

            $rules = CompanyProfileInput::rules();
            $rules['phone'] = ['present', 'nullable', 'string', 'max:50'];
            $fields = SettingsInput::validate($request, $rules);

            // The profile allowlist excludes slug, status and all ownership fields.
            $locked->update($fields);

            return $locked->refresh();
        });

        return ApiResponse::success(data: new CompanySettingsResource($updated));
    }
}
