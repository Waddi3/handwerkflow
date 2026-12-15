<?php

declare(strict_types=1);

namespace App\Modules\Companies\Support;

use App\Models\User;
use App\Modules\Companies\Enums\CompanyRole;
use App\Modules\Companies\Enums\MembershipStatus;
use App\Modules\Companies\Models\Company;
use App\Modules\Companies\Models\CompanyMembership;
use Illuminate\Http\Request;

final class CompanyAccess
{
    public static function verifiedUser(Request $request): User
    {
        $user = $request->user();

        abort_unless($user instanceof User, 401);
        abort_unless($user->hasVerifiedEmail(), 403);

        return $user;
    }

    public static function platformAdministrator(Request $request): User
    {
        $user = self::verifiedUser($request);

        abort_unless($user->isSuperAdmin(), 403);

        return $user;
    }

    public static function activeMembership(User $user, Company $company): CompanyMembership
    {
        abort_unless($company->isActive(), 404);

        $membership = $user->memberships()
            ->where('company_id', $company->getKey())
            ->where('status', MembershipStatus::Active->value)
            ->first();

        abort_unless($membership instanceof CompanyMembership, 404);

        return $membership;
    }

    public static function companyAdministrator(User $user, Company $company): CompanyMembership
    {
        $membership = self::activeMembership($user, $company);

        abort_unless(
            $membership->roles()
                ->where('role', CompanyRole::CompanyAdmin->value)
                ->exists(),
            403,
        );

        return $membership;
    }
}
