<?php

declare(strict_types=1);

namespace App\Modules\WorkOrders\Actions;

use App\Models\User;
use App\Modules\Companies\Models\CompanyMembership;
use App\Modules\Companies\Support\CompanyAccess;
use App\Modules\Notifications\Support\NotificationRecorder;
use App\Modules\Scheduling\Support\SchedulingGuard;
use App\Modules\ServiceRequests\Actions\ServiceRequestWorkflow;
use App\Modules\ServiceRequests\Models\ServiceRequest;
use App\Modules\WorkOrders\Enums\WorkOrderStatus as Status;
use App\Modules\WorkOrders\Models\WorkOrder;
use App\Modules\WorkOrders\Models\WorkOrderEvent;
use App\Modules\WorkOrders\Support\WorkOrderAccess;
use App\Modules\WorkReports\Support\WorkReportAccess;
use Illuminate\Http\Request;

final class WorkOrderWorkflow
{
    /** @return list<string> */
    public static function actions(WorkOrder $record, CompanyMembership $membership): array
    {
        $manager = CompanyAccess::manager($membership);
        $assigned = WorkOrderAccess::assigned($membership, $record);
        $ready = WorkOrderAccess::parentReady($record);

        return match ($record->status) {
            Status::Unassigned => $manager ? ['cancel'] : [],
            Status::Assigned => [
                ...($assigned && $ready ? ['start'] : []),
                ...($manager || $assigned ? ['hold'] : []),
                ...($manager ? ['cancel'] : []),
            ],
            Status::InProgress => [
                ...($manager || $assigned ? ['hold'] : []),
                ...($manager ? ['cancel'] : []),
            ],
            Status::OnHold => [
                ...(($manager || $assigned) && $ready ? ['resume'] : []),
                ...($manager ? ['cancel'] : []),
            ],
            default => [],
        };
    }

    public static function created(WorkOrder $record, User $actor): void
    {
        self::event($record, $actor, 'create', null, null, null, null);
    }

    public static function assigned(WorkOrder $record, User $actor, CompanyMembership $technician, ?string $reason): void
    {
        $from = $record->status;
        $previous = $record->assigned_membership_id;
        SchedulingGuard::ensureOrderFree($record);
        abort_if((string) $previous === (string) $technician->getKey(), 409, 'This technician is already assigned.');
        $record->forceFill([
            'assigned_membership_id' => $technician->getKey(),
            'status' => $from === Status::Unassigned ? Status::Assigned : $from,
        ])->save();

        self::event($record, $actor, $previous === null ? 'assign' : 'reassign', $from, $reason, null, $previous);
    }

    public static function transition(WorkOrder $record, CompanyMembership $membership, User $actor, Request $request, string $action): void
    {
        abort_if($action === 'start' && ! WorkOrderAccess::assigned($membership, $record), 403);
        abort_if($action === 'cancel' && ! CompanyAccess::manager($membership), 403);
        abort_unless(in_array($action, self::actions($record, $membership), true), 409, 'This work order transition is not available.');

        $request->validate([
            'reason' => [in_array($action, ['hold', 'cancel'], true) ? 'required' : 'nullable', 'string', 'max:2000'],
            'expected_resume_date' => $action === 'hold'
                ? ['nullable', 'date_format:Y-m-d', 'after_or_equal:today']
                : ['prohibited'],
        ]);

        $from = $record->status;
        $to = match ($action) {
            'start' => Status::InProgress,
            'hold' => Status::OnHold,
            'resume' => $record->held_from_status,
            'cancel' => Status::Cancelled,
            default => null,
        };
        abort_unless($to instanceof Status, 409);

        if ($action === 'cancel') {
            SchedulingGuard::ensureOrderFree($record);
            WorkReportAccess::ensureNoOpenReport($record);
        }

        $record->forceFill([
            'status' => $to,
            'held_from_status' => $to === Status::OnHold ? $from : null,
        ])->save();

        self::event(
            $record,
            $actor,
            $action,
            $from,
            $request->filled('reason') ? $request->string('reason')->toString() : null,
            $request->filled('expected_resume_date') ? $request->string('expected_resume_date')->toString() : null,
            $record->assigned_membership_id,
        );

        if ($action === 'start') {
            $parent = $record->serviceRequest;
            abort_unless($parent instanceof ServiceRequest, 409);
            ServiceRequestWorkflow::startedWork($parent, $actor);
        }
    }

    // Called only by final work-report approval under the company lock.
    public static function completedByReport(WorkOrder $record, User $actor): void
    {
        abort_unless($record->status === Status::InProgress && WorkOrderAccess::parentReady($record), 409, 'The work order is not ready for completion.');
        abort_if(SchedulingGuard::hasOpenForOrder($record), 409, 'Current or future appointments must be cancelled before completion.');
        WorkReportAccess::ensureNoOpenReport($record);
        abort_unless(WorkReportAccess::hasApprovedFinal($record), 409, 'An approved final report is required.');

        $record->forceFill([
            'status' => Status::Completed,
            'held_from_status' => null,
        ])->save();
        self::event($record, $actor, 'complete', Status::InProgress, null, null, $record->assigned_membership_id);
    }

    private static function event(
        WorkOrder $record,
        User $actor,
        string $action,
        ?Status $from,
        ?string $reason,
        ?string $expectedResumeDate,
        mixed $previousMembership,
    ): void {
        $event = new WorkOrderEvent;
        $event->forceFill([
            'company_id' => $record->company_id,
            'work_order_id' => $record->getKey(),
            'actor_id' => $actor->getKey(),
            'action' => $action,
            'from_status' => $from,
            'to_status' => $record->status,
            'reason' => $reason,
            'expected_resume_date' => $expectedResumeDate,
            'previous_membership_id' => $previousMembership,
            'assigned_membership_id' => $record->assigned_membership_id,
        ])->save();

        NotificationRecorder::order($record, $actor, $action, (int) $event->getKey());
    }
}
