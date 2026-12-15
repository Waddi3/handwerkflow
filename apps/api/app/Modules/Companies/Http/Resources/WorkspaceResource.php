<?php

declare(strict_types=1);

namespace App\Modules\Companies\Http\Resources;

use App\Modules\Companies\Models\Company;
use App\Modules\Companies\Models\CompanyMembership;
use App\Modules\Companies\Models\CompanyMembershipRole;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin CompanyMembership */
class WorkspaceResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $company = $this->company;

        abort_unless($company instanceof Company, 404);

        return [
            'membership_id' => $this->public_id,
            'company' => [
                'id' => $company->public_id,
                'name' => $company->name,
                'slug' => $company->slug,
            ],
            'roles' => $this->roles
                ->map(fn (CompanyMembershipRole $role): string => $role->role->value)
                ->sort()
                ->values()
                ->all(),
        ];
    }
}
