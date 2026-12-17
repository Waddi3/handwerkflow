<?php

declare(strict_types=1);

namespace App\Modules\Notifications\Support;

use App\Models\User;
use App\Modules\Scheduling\Models\Appointment;
use App\Modules\ServiceRequests\Models\ServiceRequest;
use App\Modules\WorkOrders\Models\WorkOrder;
use App\Modules\WorkReports\Models\WorkReport;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

final class NotificationRecorder
{
    public static function publicRequest(ServiceRequest $record, int $eventId): void
    {
        self::deliver((int) $record->company_id, 'manager', 'request_received', 'service_request', (string) $record->public_id, $eventId);
    }

    public static function order(WorkOrder $record, User $actor, string $action, int $eventId): void
    {
        $type = match ($action) {
            'assign', 'reassign' => 'order_assigned',
            'cancel' => 'order_cancelled',
            default => null,
        };

        if ($type === null || $record->assigned_membership_id === null) {
            return;
        }

        self::deliver((int) $record->company_id, 'technician', $type, 'work_order', (string) $record->public_id, $eventId,
            (int) $record->assigned_membership_id, (int) $actor->getKey());
    }

    public static function appointment(Appointment $record, User $actor, string $action, int $eventId): void
    {
        $type = match ($action) {
            'create' => 'appointment_scheduled',
            'reschedule' => 'appointment_rescheduled',
            'cancel' => 'appointment_cancelled',
            default => null,
        };
        $member = $record->technician?->membership;

        if ($type === null || $member === null) {
            return;
        }

        self::deliver((int) $record->company_id, 'technician', $type, 'appointment', (string) $record->public_id, $eventId,
            (int) $member->getKey(), (int) $actor->getKey());
    }

    public static function report(WorkReport $record, User $actor, string $action, int $eventId): void
    {
        if ($action === 'submit') {
            self::deliver((int) $record->company_id, 'manager', 'report_submitted', 'work_report', (string) $record->public_id, $eventId,
                actorId: (int) $actor->getKey());

            return;
        }

        $type = match ($action) {
            'request_changes' => 'report_changes_requested',
            'approve' => 'report_approved',
            'void' => 'report_voided',
            default => null,
        };

        if ($type !== null) {
            self::deliver((int) $record->company_id, 'technician', $type, 'work_report', (string) $record->public_id, $eventId,
                (int) $record->technician_membership_id, (int) $actor->getKey());
        }
    }

    /**
     * Called inside the same transaction that writes the business event.
     * Recipient eligibility is evaluated at event creation and again at read time.
     */
    private static function deliver(
        int $companyId,
        string $audience,
        string $type,
        string $targetKind,
        string $targetId,
        int $eventId,
        ?int $membershipId = null,
        ?int $actorId = null,
    ): void {
        $roles = $audience === 'manager' ? ['company_admin', 'dispatcher'] : ['technician'];
        $query = DB::table('company_memberships as membership')
            ->join('users', 'users.id', '=', 'membership.user_id')
            ->where('membership.company_id', $companyId)
            ->where('membership.status', 'active')
            ->whereNotNull('users.email_verified_at')
            ->whereExists(function (Builder $query) use ($roles): void {
                $query->selectRaw('1')->from('company_membership_roles')
                    ->whereColumn('company_membership_roles.company_membership_id', 'membership.id')
                    ->whereIn('company_membership_roles.role', $roles);
            });

        if ($membershipId !== null) {
            $query->where('membership.id', $membershipId);
        }

        if ($actorId !== null) {
            $query->where('membership.user_id', '!=', $actorId);
        }

        // Batch fan-out; an event is delivered at most once to each membership.
        $query->select('membership.id')->chunkById(100, function ($recipients) use ($companyId, $audience, $type, $targetKind, $targetId, $eventId): void {
            $rows = [];
            $now = now('UTC');
            foreach ($recipients as $recipient) {
                $rows[] = [
                    'public_id' => strtolower((string) Str::ulid()),
                    'company_id' => $companyId,
                    'recipient_membership_id' => $recipient->id,
                    'audience' => $audience,
                    'type' => $type,
                    'target_kind' => $targetKind,
                    'target_id' => $targetId,
                    'source_event_id' => $eventId,
                    'created_at' => $now,
                ];
            }

            DB::table('workspace_notifications')->insertOrIgnore($rows);
        }, 'membership.id', 'id');
    }
}
