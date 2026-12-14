<?php

namespace Database\Factories;

use App\Models\User;
use App\Modules\Auth\Enums\AuthProvider;
use App\Modules\Auth\Models\AuthIdentity;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<AuthIdentity>
 */
class AuthIdentityFactory extends Factory
{
    protected $model = AuthIdentity::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'provider' => AuthProvider::Google,
            'provider_user_id' => (string) Str::uuid(),
        ];
    }
}
