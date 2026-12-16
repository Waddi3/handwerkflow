<?php

declare(strict_types=1);

namespace App\Modules\Scheduling\Support;

use App\Modules\Companies\Models\Company;
use App\Modules\Companies\Models\CompanyMembership;
use App\Modules\Scheduling\Models\Appointment;
use App\Modules\WorkOrders\Support\WorkOrderAccess;
use Illuminate\Database\Eloquent\Builder;

final class AppointmentAccess
{
    /** @return Builder<Appointment> */
    public static function query(Company $company, CompanyMembership $actor, bool $mine = false): Builder
    {
        $query = Appointment::query()->where('company_id', $company->getKey())
            ->with(['workOrder.serviceRequest', 'technician.membership.user']);

        if ($mine || ! WorkOrderAccess::manager($actor)) {
            $query->whereHas('technician', fn ($query) => $query->where('company_membership_id', $actor->getKey()))
                ->whereHas('workOrder', fn ($query) => $query->where('assigned_membership_id', $actor->getKey()));
        }

        return $query;
    }

    public static function record(Company $company, CompanyMembership $actor, string $id, bool $lock = false): Appointment
    {
        $query = self::query($company, $actor)->where('public_id', $id);
        if ($lock) {
            $query->lockForUpdate();
        }

        return $query->firstOrFail();
    }
}
