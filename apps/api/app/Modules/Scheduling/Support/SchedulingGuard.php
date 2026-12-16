<?php

declare(strict_types=1);

namespace App\Modules\Scheduling\Support;

use App\Modules\Companies\Models\CompanyMembership;
use App\Modules\Scheduling\Enums\AppointmentStatus;
use App\Modules\Scheduling\Models\Appointment;
use App\Modules\Technicians\Models\TechnicianProfile;
use App\Modules\Technicians\Models\TechnicianWorkingHour;
use App\Modules\Technicians\Support\TechnicianAccess;
use App\Modules\WorkOrders\Enums\WorkOrderStatus;
use App\Modules\WorkOrders\Models\WorkOrder;
use App\Modules\WorkOrders\Support\WorkOrderAccess;
use Illuminate\Database\Eloquent\Builder;

final class SchedulingGuard
{
    // Every mutation using this guard holds the same company row lock.
    /** @return Builder<Appointment> */
    private static function open(): Builder
    {
        return Appointment::query()->where('status', AppointmentStatus::Scheduled->value)
            ->where('ends_at', '>', now('UTC')->format('Y-m-d H:i:s'));
    }

    public static function profileForOrder(WorkOrder $order): TechnicianProfile
    {
        abort_unless(WorkOrderAccess::parentReady($order)
            && in_array($order->status, [WorkOrderStatus::Assigned, WorkOrderStatus::InProgress], true), 409,
            'The work order must be assigned and ready for scheduling.');

        $profile = TechnicianProfile::query()->where('company_id', $order->company_id)
            ->where('company_membership_id', $order->assigned_membership_id)
            ->with(['membership.user', 'membership.roles'])->first();
        abort_unless($profile instanceof TechnicianProfile && TechnicianAccess::operational($profile), 409,
            'The assigned technician needs an active verified membership and an active profile.');

        return $profile;
    }

    /** @return list<array{weekday: int, starts_at: string, ends_at: string}> */
    public static function hours(TechnicianProfile $profile): array
    {
        return array_values($profile->workingHours()->get()->map(static fn (TechnicianWorkingHour $hour): array => [
            'weekday' => (int) $hour->weekday,
            'starts_at' => substr((string) $hour->getRawOriginal('starts_at'), 0, 5),
            'ends_at' => substr((string) $hour->getRawOriginal('ends_at'), 0, 5),
        ])->all());
    }

    public static function checkSlot(WorkOrder $order, TechnicianProfile $profile, string $start, string $end, string $localStart, string $localEnd, ?Appointment $except = null): void
    {
        abort_unless(AppointmentTime::covered($localStart, $localEnd, self::hours($profile)), 409,
            'The appointment must fit the technician working hours, without crossing a break.');

        abort_if($profile->unavailability()->whereNull('cancelled_at')->where('timezone', $profile->timezone)
            ->where('starts_at', '<', $localEnd)->where('ends_at', '>', $localStart)->exists(), 409,
            'The technician is unavailable during the requested time.');

        $query = Appointment::query()->where('company_id', $order->company_id)
            ->where('status', AppointmentStatus::Scheduled->value)
            ->where('starts_at', '<', $end)->where('ends_at', '>', $start)
            ->where(fn ($query) => $query->where('technician_profile_id', $profile->getKey())->orWhere('work_order_id', $order->getKey()));

        if ($except !== null) {
            $query->where('id', '!=', $except->getKey());
        }

        abort_if($query->exists(), 409, 'The technician or work order already has an overlapping appointment.');
    }

    public static function hasOpenForOrder(WorkOrder $order): bool
    {
        return self::open()->where('company_id', $order->company_id)->where('work_order_id', $order->getKey())->exists();
    }

    public static function ensureOrderFree(WorkOrder $order): void
    {
        abort_if(self::hasOpenForOrder($order), 409, 'Cancel current or future appointments before reassigning or cancelling the work order.');
    }

    public static function ensureMembershipFree(CompanyMembership $membership): void
    {
        abort_if(self::open()->where('company_id', $membership->company_id)
            ->whereHas('technician', fn ($query) => $query->where('company_membership_id', $membership->getKey()))->exists(),
            409, 'Resolve current or future appointments before removing technician access.');
    }

    public static function ensureTimezoneFree(TechnicianProfile $profile): void
    {
        abort_if(self::open()->where('technician_profile_id', $profile->getKey())->exists(), 409,
            'Cancel current or future appointments before changing the profile timezone.');
    }

    /** @param list<array{weekday: int, starts_at: string, ends_at: string}> $windows */
    public static function ensureHoursCompatible(TechnicianProfile $profile, array $windows): void
    {
        $appointments = self::open()->where('technician_profile_id', $profile->getKey())->cursor();
        foreach ($appointments as $appointment) {
            abort_unless(AppointmentTime::covered(
                (string) $appointment->getRawOriginal('local_starts_at'),
                (string) $appointment->getRawOriginal('local_ends_at'),
                $windows,
            ), 409, 'The new working hours conflict with a current or future appointment.');
        }
    }

    public static function ensurePeriodCompatible(TechnicianProfile $profile, string $start, string $end): void
    {
        abort_if(self::open()->where('technician_profile_id', $profile->getKey())->where('timezone', $profile->timezone)
            ->where('local_starts_at', '<', $end)->where('local_ends_at', '>', $start)->exists(),
            409, 'This time block conflicts with a current or future appointment.');
    }
}
