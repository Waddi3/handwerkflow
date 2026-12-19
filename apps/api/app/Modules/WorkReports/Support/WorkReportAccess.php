<?php

declare(strict_types=1);

namespace App\Modules\WorkReports\Support;

use App\Modules\Companies\Models\Company;
use App\Modules\Companies\Models\CompanyMembership;
use App\Modules\Companies\Support\CompanyAccess;
use App\Modules\WorkOrders\Enums\WorkOrderStatus;
use App\Modules\WorkOrders\Models\WorkOrder;
use App\Modules\WorkOrders\Support\WorkOrderAccess;
use App\Modules\WorkReports\Enums\WorkReportOutcome;
use App\Modules\WorkReports\Enums\WorkReportStatus;
use App\Modules\WorkReports\Models\WorkReport;
use Illuminate\Database\Eloquent\Builder;

final class WorkReportAccess
{
    /** @return Builder<WorkReport> */
    public static function query(Company $company, CompanyMembership $actor, bool $mine = false): Builder
    {
        $query = WorkReport::query()->where('company_id', $company->getKey());

        if ($mine || ! CompanyAccess::manager($actor)) {
            $query->where('technician_membership_id', $actor->getKey());
        }

        return $query;
    }

    public static function record(Company $company, CompanyMembership $actor, string $publicId, bool $lock = false): WorkReport
    {
        $query = self::query($company, $actor)->where('public_id', $publicId);
        if ($lock) {
            $query->lockForUpdate();
        }

        return $query->firstOrFail()->load(['workOrder.serviceRequest', 'technician.user', 'reviewer']);
    }

    public static function author(WorkReport $record, CompanyMembership $actor): bool
    {
        return CompanyAccess::technician($actor) && (string) $record->technician_membership_id === (string) $actor->getKey();
    }

    public static function orderReady(WorkOrder $order): bool
    {
        return $order->status === WorkOrderStatus::InProgress && WorkOrderAccess::parentReady($order);
    }

    public static function open(WorkOrder $order): bool
    {
        return WorkReport::query()->where('company_id', $order->company_id)->where('work_order_id', $order->getKey())
            ->whereIn('status', [WorkReportStatus::Draft->value, WorkReportStatus::Submitted->value, WorkReportStatus::ChangesRequested->value])->exists();
    }

    public static function hasApprovedFinal(WorkOrder $order): bool
    {
        return WorkReport::query()->where('company_id', $order->company_id)->where('work_order_id', $order->getKey())
            ->where('status', WorkReportStatus::Approved->value)->where('outcome', WorkReportOutcome::Completed->value)->exists();
    }

    public static function ensureNoOpenReport(WorkOrder $order): void
    {
        abort_if(self::open($order), 409, 'Resolve or void the open work report first.');
    }

    /** @return list<string> */
    public static function actions(WorkReport $record, CompanyMembership $actor): array
    {
        $order = $record->workOrder;
        $author = self::author($record, $actor);
        $manager = CompanyAccess::manager($actor);
        $ready = $order instanceof WorkOrder && self::orderReady($order);
        $assigned = $order instanceof WorkOrder && WorkOrderAccess::assigned($actor, $order);
        $write = $author && $assigned && $ready;
        $review = $manager && (string) $record->technician_membership_id !== (string) $actor->getKey();

        return match ($record->status) {
            WorkReportStatus::Draft, WorkReportStatus::ChangesRequested => [
                ...($write ? ['update', 'submit'] : []),
                ...($manager ? ['void'] : []),
            ],
            WorkReportStatus::Submitted => [
                ...($review && $ready ? ['approve', 'request_changes'] : []),
                ...($manager ? ['void'] : []),
            ],
            default => [],
        };
    }
}
