<?php

declare(strict_types=1);

namespace App\Modules\Auth\Http\Resources;

use App\Models\User;
use App\Modules\Auth\Enums\AuthProvider;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin User
 */
class UserResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->public_id,
            'first_name' => $this->first_name,
            'last_name' => $this->last_name,
            'full_name' => $this->fullName(),
            'email' => $this->email,
            'email_verified' => $this->hasVerifiedEmail(),
            'is_super_admin' => $this->isSuperAdmin(),
            'has_password' => $this->password !== null,
            'preferences' => [
                'locale' => $this->preferred_locale,
                'theme' => $this->preferred_theme,
            ],
            'google_linked' => $this->authIdentities()
                ->where('provider', AuthProvider::Google->value)
                ->exists(),
        ];
    }
}
