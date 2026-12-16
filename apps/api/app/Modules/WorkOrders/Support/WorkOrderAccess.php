<?php

declare(strict_types=1);

namespace App\Modules\WorkOrders\Support;

use App\Modules\Companies\Enums\CompanyRole;
use App\Modules\Companies\Enums\MembershipStatus;
use App\Modules\Companies\Models\Company;
use App\Modules\Companies\Models\CompanyMembership;
use App\Modules\Companies\Models\CompanyMembershipRole;
use App\Modules\Companies\Support\CompanyAccess;
use App\Modules\ServiceRequests\Enums\ServiceRequestStatus;
use App\Modules\WorkOrders\Enums\WorkOrderStatus;
use App\Modules\WorkOrders\Models\WorkOrder;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;

final class WorkOrderAccess
{
    public static function membership(Request $request, Company $company, bool $managerOnly = false): CompanyMembership
    {
        $membership = CompanyAccess::activeMembership(CompanyAccess::verifiedUser($request), $company)->load('roles');
        abort_unless(self::manager($membership) || (! $managerOnly && self::technician($membership)), 403);

        return $membership;
    }

    public static function manager(CompanyMembership $membership): bool
    {
        return $membership->roles->contains(
            static fn (CompanyMembershipRole $role): bool => in_array($role->role, [CompanyRole::CompanyAdmin, CompanyRole::Dispatcher], true)
        );
    }

    public static function technician(CompanyMembership $membership): bool
    {
        return $membership->roles->contains(
            static fn (CompanyMembershipRole $role): bool => $role->role === CompanyRole::Technician
        );
    }

    public static function assigned(CompanyMembership $membership, WorkOrder $record): bool
    {
        return self::technician($membership) && (string) $record->assigned_membership_id === (string) $membership->getKey();
    }

    public static function lockCompany(Company $company): Company
    {
        return Company::query()->whereKey($company->getKey())->lockForUpdate()->firstOrFail();
    }

    /** @return Builder<WorkOrder> */
    public static function query(Company $company, CompanyMembership $membership): Builder
    {
        $query = WorkOrder::query()->where('company_id', $company->getKey());

        if (! self::manager($membership)) {
            $query->where('assigned_membership_id', $membership->getKey());
        }

        return $query;
    }

    public static function record(Company $company, CompanyMembership $membership, string $publicId, bool $lock = false): WorkOrder
    {
        $query = self::query($company, $membership)->where('public_id', $publicId);

        if ($lock) {
            $query->lockForUpdate();
        }

        return $query->firstOrFail()->load(['serviceRequest', 'assignedMembership.user']);
    }

    /** @return Builder<CompanyMembership> */
    public static function eligibleTechnicians(Company $company): Builder
    {
        return CompanyMembership::query()
            ->where('company_id', $company->getKey())
            ->where('status', MembershipStatus::Active->value)
            ->whereHas('roles', fn ($query) => $query->where('role', CompanyRole::Technician->value))
            ->whereHas('user', fn ($query) => $query->whereNotNull('email_verified_at'));
    }

    public static function parentReady(WorkOrder $record): bool
    {
        return in_array($record->serviceRequest?->status, [ServiceRequestStatus::Accepted, ServiceRequestStatus::InProgress], true);
    }

    public static function editable(WorkOrder $record, CompanyMembership $membership): bool
    {
        return self::manager($membership) && self::parentReady($record)
            && in_array($record->status, [WorkOrderStatus::Unassigned, WorkOrderStatus::Assigned], true);
    }

    public static function assignable(WorkOrder $record, CompanyMembership $membership): bool
    {
        return self::manager($membership) && self::parentReady($record)
            && (in_array($record->status, [WorkOrderStatus::Unassigned, WorkOrderStatus::Assigned], true)
                || ($record->status === WorkOrderStatus::OnHold && $record->held_from_status === WorkOrderStatus::Assigned));
    }

    public static function ensureNoOpenAssignments(CompanyMembership $membership): void
    {
        abort_if(WorkOrder::query()
            ->where('company_id', $membership->company_id)
            ->where('assigned_membership_id', $membership->getKey())
            ->whereNotIn('status', [WorkOrderStatus::Completed->value, WorkOrderStatus::Cancelled->value])
            ->exists(), 409, 'Resolve or reassign open work orders before removing technician access.');
    }
}
