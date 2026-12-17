<?php

declare(strict_types=1);

namespace App\Modules\WorkReports\Support;

use App\Models\User;
use App\Modules\Notifications\Support\NotificationRecorder;
use App\Modules\WorkReports\Models\WorkReport;
use App\Modules\WorkReports\Models\WorkReportEvent;

final class WorkReportHistory
{
    /** @return array<string, mixed> */
    public static function snapshot(WorkReport $record): array
    {
        return [
            'version' => $record->version,
            'status' => $record->status->value,
            'outcome' => $record->outcome->value,
            'summary' => $record->summary,
            'notes' => $record->notes,
            'time_entries' => $record->time_entries,
            'materials' => $record->materials,
            'total_minutes' => $record->total_minutes,
            'submitted_at' => $record->submitted_at?->toISOString(),
            'reviewed_at' => $record->reviewed_at?->toISOString(),
            'review_reason' => $record->review_reason,
        ];
    }

    /** @param array<string, mixed>|null $previous */
    public static function record(WorkReport $record, User $actor, string $action, ?array $previous, ?string $reason = null): void
    {
        $event = new WorkReportEvent;
        $event->forceFill([
            'company_id' => $record->company_id,
            'work_report_id' => $record->getKey(),
            'actor_id' => $actor->getKey(),
            'action' => $action,
            'previous' => $previous,
            'current' => self::snapshot($record),
            'reason' => $reason,
        ])->save();

        NotificationRecorder::report($record, $actor, $action, (int) $event->getKey());
    }
}
