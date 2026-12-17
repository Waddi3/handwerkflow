<?php

declare(strict_types=1);

namespace App\Modules\Notifications\Support;

use App\Modules\Companies\Models\CompanyMembership;
use App\Modules\WorkOrders\Support\WorkOrderAccess;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

final class NotificationInbox
{
    public static function query(CompanyMembership $actor): Builder
    {
        $memberId = $actor->getKey();
        $manager = WorkOrderAccess::manager($actor);
        $technician = WorkOrderAccess::technician($actor);
        $query = DB::table('workspace_notifications')
            ->where('company_id', $actor->company_id)
            ->where('recipient_membership_id', $memberId);

        // A notification never grants access to an entity. Recheck the
        // current role, tenant and assignment on all reads AND updates.
        return $query->where(function (Builder $query) use ($manager, $technician, $memberId): void {
            if ($manager) {
                $query->orWhere(function (Builder $managerQuery): void {
                    $managerQuery->where('audience', 'manager')
                        ->where(function (Builder $targets): void {
                            self::target($targets, 'service_request', 'service_requests');
                            self::target($targets, 'work_report', 'work_reports');
                        });
                });
            }

            if ($technician) {
                $query->orWhere(function (Builder $technicianQuery) use ($memberId): void {
                    $technicianQuery->where('audience', 'technician')
                        ->where(function (Builder $targets) use ($memberId): void {
                            self::target($targets, 'work_order', 'work_orders', 'assigned_membership_id', $memberId);
                            self::target($targets, 'work_report', 'work_reports', 'technician_membership_id', $memberId);
                            $targets->orWhere(function (Builder $appointments) use ($memberId): void {
                                $appointments->where('target_kind', 'appointment')
                                    ->whereExists(function (Builder $target) use ($memberId): void {
                                        $target->selectRaw('1')->from('appointments')
                                            ->join('technician_profiles', 'technician_profiles.id', '=', 'appointments.technician_profile_id')
                                            ->join('work_orders', 'work_orders.id', '=', 'appointments.work_order_id')
                                            ->whereColumn('appointments.public_id', 'workspace_notifications.target_id')
                                            ->whereColumn('appointments.company_id', 'workspace_notifications.company_id')
                                            ->whereColumn('technician_profiles.company_id', 'appointments.company_id')
                                            ->whereColumn('work_orders.company_id', 'appointments.company_id')
                                            ->where('technician_profiles.company_membership_id', $memberId)
                                            ->where('work_orders.assigned_membership_id', $memberId);
                                    });
                            });
                        });
                });
            }

            if (! $manager && ! $technician) {
                $query->whereRaw('1 = 0');
            }
        });
    }

    private static function target(Builder $query, string $kind, string $table, ?string $ownerColumn = null, mixed $memberId = null): void
    {
        $query->orWhere(function (Builder $match) use ($kind, $table, $ownerColumn, $memberId): void {
            $match->where('target_kind', $kind)->whereExists(function (Builder $target) use ($table, $ownerColumn, $memberId): void {
                $target->selectRaw('1')->from($table)
                    ->whereColumn($table.'.public_id', 'workspace_notifications.target_id')
                    ->whereColumn($table.'.company_id', 'workspace_notifications.company_id');

                if ($ownerColumn !== null) {
                    $target->where($table.'.'.$ownerColumn, $memberId);
                }
            });
        });
    }
}
