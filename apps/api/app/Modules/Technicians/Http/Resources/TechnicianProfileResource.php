<?php

declare(strict_types=1);

namespace App\Modules\Technicians\Http\Resources;

use App\Modules\Companies\Models\CompanyMembership;
use App\Modules\Technicians\Models\TechnicianProfile;
use App\Modules\Technicians\Support\TechnicianAccess;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class TechnicianProfileResource extends JsonResource
{
    public function __construct(TechnicianProfile $resource, private CompanyMembership $actor)
    {
        parent::__construct($resource);
    }

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        /** @var TechnicianProfile $record */
        $record = $this->resource;
        $membership = $record->membership;
        $user = $membership?->user;
        $admin = TechnicianAccess::administrator($this->actor);
        $own = TechnicianAccess::own($this->actor, $record);

        return [
            'id' => $record->public_id,
            'membership_id' => $membership?->public_id,
            'name' => trim($user?->first_name.' '.$user?->last_name),
            'email' => $admin || $own ? $user?->email : null,
            'specialization' => $record->specialization,
            'skills' => $record->skills,
            'work_phone' => $record->work_phone,
            'timezone' => $record->timezone,
            'status' => $record->status->value,
            'membership_eligible' => $membership instanceof CompanyMembership && TechnicianAccess::eligibleMembership($membership),
            'assignable' => TechnicianAccess::operational($record),
            'has_working_hours' => (int) $record->getAttribute('working_hours_count') > 0,
            'can_manage' => $admin,
            'deactivated_at' => $admin ? $record->deactivated_at?->toISOString() : null,
            'deactivation_reason' => $admin ? $record->deactivation_reason : null,
            'created_at' => $record->created_at?->toISOString(),
            'updated_at' => $record->updated_at?->toISOString(),
        ];
    }
}
