<?php

declare(strict_types=1);

namespace App\Modules\Companies\Http\Resources;

use App\Models\User;
use App\Modules\Companies\Models\CompanyMembership;
use App\Modules\Companies\Models\CompanyMembershipRole;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin CompanyMembership */
class CompanyMemberResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $user = $this->user;

        abort_unless($user instanceof User, 404);

        return [
            'id' => $this->public_id,
            'user' => [
                'id' => $user->public_id,
                'name' => trim($user->first_name.' '.$user->last_name),
                'email' => $user->email,
            ],
            'status' => $this->status->value,
            'roles' => $this->roles
                ->map(fn (CompanyMembershipRole $role): string => $role->role->value)
                ->sort()
                ->values()
                ->all(),
        ];
    }
}
