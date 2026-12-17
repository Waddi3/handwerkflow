<?php

declare(strict_types=1);

namespace App\Modules\Dashboard\Support;

use App\Modules\Scheduling\Models\Appointment;
use App\Modules\Scheduling\Support\AppointmentTime;
use App\Modules\ServiceRequests\Models\ServiceRequest;
use App\Modules\WorkOrders\Models\WorkOrder;
use App\Modules\WorkReports\Models\WorkReport;
use Illuminate\Database\Eloquent\Builder;

final class DashboardQueues
{
    public const LIMIT = 5;

    /**
     * @param  Builder<ServiceRequest>  $query
     * @return array<int, array<string, mixed>>
     */
    public static function requests(Builder $query): array
    {
        return $query->orderBy('id')->limit(self::LIMIT)
            ->get(['id', 'public_id', 'subject', 'status', 'created_at'])
            ->map(static fn (ServiceRequest $record): array => [
                'id' => $record->public_id,
                'subject' => $record->subject,
                'status' => $record->status->value,
                'created_at' => $record->created_at?->toISOString(),
            ])->values()->all();
    }

    /**
     * @param  Builder<WorkOrder>  $query
     * @return array<int, array<string, mixed>>
     */
    public static function workOrders(Builder $query): array
    {
        return $query->orderBy('id')->limit(self::LIMIT)
            ->get(['id', 'public_id', 'title', 'status', 'created_at'])
            ->map(static fn (WorkOrder $record): array => [
                'id' => $record->public_id,
                'title' => $record->title,
                'status' => $record->status->value,
                'created_at' => $record->created_at?->toISOString(),
            ])->values()->all();
    }

    /**
     * @param  Builder<WorkReport>  $query
     * @return array<int, array<string, mixed>>
     */
    public static function reports(Builder $query): array
    {
        return $query->with(['workOrder', 'technician.user'])
            ->orderBy('updated_at')->orderBy('id')->limit(self::LIMIT)
            ->get(['id', 'public_id', 'work_order_id', 'technician_membership_id', 'status', 'updated_at'])
            ->map(static fn (WorkReport $record): array => [
                'id' => $record->public_id,
                'work_order_id' => $record->workOrder?->public_id,
                'work_order_title' => $record->workOrder?->title,
                'technician_name' => trim($record->technician?->user?->first_name.' '.$record->technician?->user?->last_name),
                'status' => $record->status->value,
                'updated_at' => $record->updated_at?->toISOString(),
            ])->values()->all();
    }

    /**
     * @param  Builder<Appointment>  $query
     * @return array<int, array<string, mixed>>
     */
    public static function appointments(Builder $query): array
    {
        // AppointmentAccess supplies tenant/assignment-scoped related records.
        return $query->orderBy('starts_at')->orderBy('id')->limit(self::LIMIT)->get([
            'id', 'public_id', 'work_order_id', 'technician_profile_id',
            'starts_at', 'ends_at', 'timezone',
        ])->map(static fn (Appointment $record): array => [
            'id' => $record->public_id,
            'work_order_id' => $record->workOrder?->public_id,
            'work_order_title' => $record->workOrder?->title,
            'technician_name' => trim($record->technician?->membership?->user?->first_name.' '.$record->technician?->membership?->user?->last_name),
            'starts_at' => AppointmentTime::iso($record->getRawOriginal('starts_at')),
            'ends_at' => AppointmentTime::iso($record->getRawOriginal('ends_at')),
            'timezone' => $record->timezone,
        ])->values()->all();
    }
}
