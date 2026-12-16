<?php

declare(strict_types=1);

namespace App\Modules\Companies\Actions;

use App\Modules\Companies\Enums\CompanyRole;
use App\Modules\Companies\Enums\MembershipStatus;
use App\Modules\Companies\Models\Company;
use App\Modules\Companies\Models\CompanyMembership;
use App\Modules\Companies\Models\CompanyMembershipRole;
use App\Modules\WorkOrders\Support\WorkOrderAccess;

final class CompanyMemberAction
{
    /**
     * Caller must hold the company and membership row locks in one transaction
     * and recheck the actor's company administrator authorization.
     *
     * @param  list<string>  $roles
     */
    public function updateRoles(Company $company, CompanyMembership $membership, array $roles): CompanyMembership
    {
        if (! in_array(CompanyRole::Technician->value, $roles, true)) {
            WorkOrderAccess::ensureNoOpenAssignments($membership);
        }

        if (! in_array(CompanyRole::CompanyAdmin->value, $roles, true)) {
            $this->ensureAdministratorRemains($company, $membership);
        }

        $membership->roles()->whereNotIn('role', $roles)->delete();

        foreach ($roles as $role) {
            if ($membership->roles()->where('role', $role)->exists()) {
                continue;
            }

            $record = new CompanyMembershipRole;
            $record->forceFill([
                'company_membership_id' => $membership->getKey(),
                'role' => CompanyRole::from($role),
            ])->save();
        }

        // Reload relations so the response reflects the committed role set.
        return $membership->load(['user', 'roles']);
    }

    /**
     * Caller must hold the same locks as updateRoles.
     */
    public function changeStatus(
        Company $company,
        CompanyMembership $membership,
        MembershipStatus $status,
    ): CompanyMembership {
        if ($status === MembershipStatus::Inactive) {
            WorkOrderAccess::ensureNoOpenAssignments($membership);
            $this->ensureAdministratorRemains($company, $membership);
        } else {
            abort_unless($membership->roles()->exists(), 409, 'The membership must have at least one role.');
        }

        if ($membership->status !== $status) {
            $membership->forceFill(['status' => $status])->save();
        }

        return $membership->load(['user', 'roles']);
    }

    private function ensureAdministratorRemains(Company $company, CompanyMembership $membership): void
    {
        if (! $membership->isActive() || ! $membership->roles()
            ->where('role', CompanyRole::CompanyAdmin->value)
            ->exists()) {
            return;
        }

        $anotherAdministrator = $company->memberships()
            ->where('id', '!=', $membership->getKey())
            ->where('status', MembershipStatus::Active->value)
            ->whereHas('roles', fn ($query) => $query->where('role', CompanyRole::CompanyAdmin->value))
            ->whereHas('user', fn ($query) => $query->whereNotNull('email_verified_at'))
            ->exists();

        abort_unless($anotherAdministrator, 409, 'The last active company administrator cannot be removed or deactivated.');
    }
}
