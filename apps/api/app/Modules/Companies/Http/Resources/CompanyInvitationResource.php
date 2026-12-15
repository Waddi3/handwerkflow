<?php

declare(strict_types=1);

namespace App\Modules\Companies\Http\Resources;

use App\Modules\Companies\Models\CompanyInvitation;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin CompanyInvitation */
class CompanyInvitationResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->public_id,
            'email' => $this->email,
            'roles' => $this->roles,
            'is_initial_admin' => $this->is_initial_admin,
            'status' => $this->state(),
            'notification_status' => $this->notification_status->value,
            'last_issued_at' => $this->last_issued_at->toISOString(),
            'expires_at' => $this->expires_at->toISOString(),
            'accepted_at' => $this->accepted_at?->toISOString(),
            'revoked_at' => $this->revoked_at?->toISOString(),
        ];
    }
}
