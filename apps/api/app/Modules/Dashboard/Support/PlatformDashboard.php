<?php

declare(strict_types=1);

namespace App\Modules\Dashboard\Support;

use App\Modules\Companies\Enums\CompanyRole;
use App\Modules\Companies\Enums\CompanyStatus;
use App\Modules\Companies\Enums\MembershipStatus;
use App\Modules\Companies\Models\Company;
use App\Modules\Companies\Models\CompanyMembership;

final class PlatformDashboard
{
    /** @return array<string, mixed> */
    public static function build(): array
    {
        $counts = DashboardCounts::statuses(Company::query()->toBase(), ['active', 'suspended']);
        $adminCompanies = CompanyMembership::query()
            ->where('status', MembershipStatus::Active->value)
            ->whereHas('roles', fn ($query) => $query->where('role', CompanyRole::CompanyAdmin->value))
            ->whereHas('user', fn ($query) => $query->whereNotNull('email_verified_at'))
            ->select('company_id');

        return [
            'generated_at' => now('UTC')->toISOString(),
            'companies' => [
                'total' => $counts['active'] + $counts['suspended'],
                'active' => $counts['active'],
                'suspended' => $counts['suspended'],
                // This is an access/readiness indicator, not an invitation-delivery claim.
                'active_without_verified_admin' => Company::query()
                    ->where('status', CompanyStatus::Active->value)
                    ->whereNotIn('id', $adminCompanies)
                    ->count(),
            ],
            'recent_companies' => Company::query()
                ->orderByDesc('id')->limit(5)->get(['id', 'public_id', 'name', 'status'])
                ->map(static fn (Company $company): array => [
                    'id' => $company->public_id,
                    'name' => $company->name,
                    'status' => $company->status->value,
                ])->values()->all(),
        ];
    }
}
