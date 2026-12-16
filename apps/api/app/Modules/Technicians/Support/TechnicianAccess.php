<?php

declare(strict_types=1);

namespace App\Modules\Technicians\Support;

use App\Modules\Companies\Enums\CompanyRole;
use App\Modules\Companies\Enums\MembershipStatus;
use App\Modules\Companies\Models\Company;
use App\Modules\Companies\Models\CompanyMembership;
use App\Modules\Companies\Models\CompanyMembershipRole;
use App\Modules\Companies\Support\CompanyAccess;
use App\Modules\Technicians\Enums\TechnicianStatus;
use App\Modules\Technicians\Models\TechnicianProfile;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;

final class TechnicianAccess
{
    public static function membership(Request $request, Company $company): CompanyMembership
    {
        return CompanyAccess::activeMembership(CompanyAccess::verifiedUser($request), $company)->load('roles');
    }

    public static function hasRole(CompanyMembership $membership, CompanyRole $role): bool
    {
        return $membership->roles->contains(static fn (CompanyMembershipRole $record): bool => $record->role === $role);
    }

    public static function administrator(CompanyMembership $membership): bool
    {
        return self::hasRole($membership, CompanyRole::CompanyAdmin);
    }

    public static function directory(CompanyMembership $membership): bool
    {
        return self::administrator($membership) || self::hasRole($membership, CompanyRole::Dispatcher);
    }

    public static function own(CompanyMembership $membership, TechnicianProfile $record): bool
    {
        return self::hasRole($membership, CompanyRole::Technician)
            && (string) $membership->getKey() === (string) $record->company_membership_id;
    }

    public static function eligibleMembership(CompanyMembership $membership): bool
    {
        return $membership->status === MembershipStatus::Active
            && $membership->user?->hasVerifiedEmail() === true
            && self::hasRole($membership, CompanyRole::Technician);
    }

    public static function operational(TechnicianProfile $record): bool
    {
        $membership = $record->membership;

        return $record->isActive() && $membership instanceof CompanyMembership && self::eligibleMembership($membership);
    }

    public static function lockCompany(Company $company): Company
    {
        return Company::query()->whereKey($company->getKey())->lockForUpdate()->firstOrFail();
    }

    /** @return Builder<CompanyMembership> */
    public static function eligibleMemberships(Company $company): Builder
    {
        return CompanyMembership::query()->where('company_id', $company->getKey())
            ->where('status', MembershipStatus::Active->value)
            ->whereHas('roles', fn ($query) => $query->where('role', CompanyRole::Technician->value))
            ->whereHas('user', fn ($query) => $query->whereNotNull('email_verified_at'));
    }

    /** @return Builder<CompanyMembership> */
    public static function unconfiguredMemberships(Company $company): Builder
    {
        return self::eligibleMemberships($company)->whereNotIn('id', TechnicianProfile::query()
            ->where('company_id', $company->getKey())->select('company_membership_id'));
    }

    /** @return Builder<CompanyMembership> */
    public static function assignableMemberships(Company $company): Builder
    {
        return self::eligibleMemberships($company)->whereIn('id', TechnicianProfile::query()
            ->where('company_id', $company->getKey())
            ->where('status', TechnicianStatus::Active->value)
            ->select('company_membership_id'));
    }

    /** @return Builder<TechnicianProfile> */
    public static function query(Company $company): Builder
    {
        return TechnicianProfile::query()->where('company_id', $company->getKey())
            ->with(['membership.user', 'membership.roles'])->withCount('workingHours');
    }

    public static function record(Company $company, CompanyMembership $actor, string $publicId): TechnicianProfile
    {
        abort_unless(self::directory($actor) || self::hasRole($actor, CompanyRole::Technician), 403);
        $record = self::query($company)->where('public_id', $publicId)->firstOrFail();
        abort_unless(self::administrator($actor) || self::own($actor, $record)
            || (self::directory($actor) && self::operational($record)), 404);

        return $record;
    }
}
