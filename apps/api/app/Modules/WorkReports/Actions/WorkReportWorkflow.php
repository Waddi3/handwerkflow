<?php

declare(strict_types=1);

namespace App\Modules\WorkReports\Actions;

use App\Models\User;
use App\Modules\Companies\Models\CompanyMembership;
use App\Modules\Companies\Support\CompanyAccess;
use App\Modules\Scheduling\Support\SchedulingGuard;
use App\Modules\WorkOrders\Actions\WorkOrderWorkflow;
use App\Modules\WorkOrders\Models\WorkOrder;
use App\Modules\WorkOrders\Support\WorkOrderAccess;
use App\Modules\WorkReports\Enums\WorkReportOutcome;
use App\Modules\WorkReports\Enums\WorkReportStatus as Status;
use App\Modules\WorkReports\Models\WorkReport;
use App\Modules\WorkReports\Support\WorkReportAccess;
use App\Modules\WorkReports\Support\WorkReportHistory;
use App\Modules\WorkReports\Support\WorkReportInput;
use Illuminate\Http\Request;

final class WorkReportWorkflow
{
    public static function create(WorkOrder $order, CompanyMembership $membership, User $actor, Request $request): WorkReport
    {
        abort_unless(WorkOrderAccess::assigned($membership, $order), 403, 'Only the assigned technician can create a work report.');
        abort_unless(WorkReportAccess::orderReady($order), 409, 'Start or resume the work order before reporting.');
        WorkReportAccess::ensureNoOpenReport($order);

        $record = new WorkReport;
        $record->forceFill([
            ...WorkReportInput::fields($request),
            'company_id' => $order->company_id,
            'work_order_id' => $order->getKey(),
            'technician_membership_id' => $membership->getKey(),
            'status' => Status::Draft,
            'version' => 1,
        ])->save();

        WorkReportHistory::record($record->refresh(), $actor, 'create', null);

        return $record;
    }

    public static function update(WorkReport $record, CompanyMembership $membership, User $actor, Request $request): void
    {
        abort_unless(WorkReportAccess::author($record, $membership), 403);
        abort_unless(in_array('update', WorkReportAccess::actions($record, $membership), true), 409, 'This report is not editable.');
        self::checkVersion($record, $request);
        $previous = WorkReportHistory::snapshot($record);

        $record->forceFill([
            ...WorkReportInput::fields($request),
            'version' => $record->version + 1,
        ])->save();
        WorkReportHistory::record($record->refresh(), $actor, 'update', $previous);
    }

    public static function transition(WorkReport $record, CompanyMembership $membership, User $actor, Request $request, string $action): void
    {
        if ($action === 'submit') {
            abort_unless(WorkReportAccess::author($record, $membership), 403);
        } else {
            abort_unless(CompanyAccess::manager($membership), 403);
            if ($action !== 'void') {
                abort_if((string) $record->technician_membership_id === (string) $membership->getKey(), 403, 'A separate manager must review this report.');
            }
        }

        abort_unless(in_array($action, WorkReportAccess::actions($record, $membership), true), 409, 'This report transition is not available.');
        self::checkVersion($record, $request);
        $reason = WorkReportInput::reason($request, in_array($action, ['request_changes', 'void'], true));
        $previous = WorkReportHistory::snapshot($record);
        $order = $record->workOrder;
        abort_unless($order instanceof WorkOrder, 409);

        if ($action === 'submit') {
            abort_unless($record->total_minutes > 0, 409, 'Record actual work or travel time before submitting.');
            $record->forceFill([
                'status' => Status::Submitted,
                'submitted_at' => now(),
                'reviewed_at' => null,
                'reviewed_by' => null,
                'review_reason' => null,
                'version' => $record->version + 1,
            ])->save();
        } else {
            $next = match ($action) {
                'approve' => Status::Approved,
                'request_changes' => Status::ChangesRequested,
                'void' => Status::Voided,
                default => abort(409),
            };

            if ($next === Status::Approved && $record->outcome === WorkReportOutcome::Completed) {
                abort_if(SchedulingGuard::hasOpenForOrder($order), 409, 'Cancel current or future appointments before completing the work order.');
            }

            $record->forceFill([
                'status' => $next,
                'reviewed_at' => now(),
                'reviewed_by' => $actor->getKey(),
                'review_reason' => $reason,
                'version' => $record->version + 1,
            ])->save();

            if ($next === Status::Approved && $record->outcome === WorkReportOutcome::Completed) {
                // Company lock serializes report approval, order and appointment mutations.
                WorkOrderWorkflow::completedByReport($order, $actor);
            }
        }

        WorkReportHistory::record($record->refresh(), $actor, $action, $previous, $reason);
    }

    private static function checkVersion(WorkReport $record, Request $request): void
    {
        abort_unless($record->version === WorkReportInput::version($request), 409, 'The report has changed. Reload before editing or reviewing.');
    }
}
