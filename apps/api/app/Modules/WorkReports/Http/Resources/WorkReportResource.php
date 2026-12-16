<?php

declare(strict_types=1);

namespace App\Modules\WorkReports\Http\Resources;

use App\Modules\Companies\Models\CompanyMembership;
use App\Modules\WorkReports\Models\WorkReport;
use App\Modules\WorkReports\Models\WorkReportEvent;
use App\Modules\WorkReports\Support\WorkReportAccess;
use App\Modules\WorkReports\Support\WorkReportHistory;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class WorkReportResource extends JsonResource
{
    public function __construct(WorkReport $resource, private CompanyMembership $actor)
    {
        parent::__construct($resource);
    }

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        /** @var WorkReport $record */
        $record = $this->resource;
        $order = $record->workOrder;
        $technician = $record->technician;
        $reviewer = $record->reviewer;

        return [
            'id' => $record->public_id,
            ...WorkReportHistory::snapshot($record),
            'work_order_id' => $order?->public_id,
            'work_order_title' => $order?->title,
            'work_order_status' => $order?->status->value,
            'service_request_id' => $order?->serviceRequest?->public_id,
            'membership_id' => $technician?->public_id,
            'technician_name' => trim($technician?->user?->first_name.' '.$technician?->user?->last_name),
            'reviewer_name' => $reviewer === null ? null : trim($reviewer->first_name.' '.$reviewer->last_name),
            'created_at' => $record->created_at?->toISOString(),
            'updated_at' => $record->updated_at?->toISOString(),
            'available_actions' => WorkReportAccess::actions($record, $this->actor),
            ...($record->relationLoaded('events') ? [
                'history' => $record->events->map(static fn (WorkReportEvent $event): array => [
                    'action' => $event->action,
                    'previous' => $event->previous,
                    'current' => $event->current,
                    'reason' => $event->reason,
                    'actor_name' => $event->actor === null ? null : trim($event->actor->first_name.' '.$event->actor->last_name),
                    'created_at' => $event->created_at?->toISOString(),
                ])->values()->all(),
            ] : []),
        ];
    }
}
