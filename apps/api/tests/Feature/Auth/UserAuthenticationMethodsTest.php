<?php

declare(strict_types=1);

namespace Tests\Feature\Auth;

use App\Models\User;
use App\Modules\Auth\Enums\AuthProvider;
use App\Modules\Auth\Models\AuthIdentity;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class UserAuthenticationMethodsTest extends TestCase
{
    use RefreshDatabase;

    public function test_current_user_reports_password_authentication_without_google(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user, 'web')
            ->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('data.has_password', true)
            ->assertJsonPath('data.google_linked', false)
            ->assertJsonMissingPath('data.password');
    }

    public function test_current_user_reports_a_linked_google_identity(): void
    {
        $user = User::factory()->create();

        AuthIdentity::factory()->for($user)->create([
            'provider' => AuthProvider::Google,
        ]);

        $this->actingAs($user, 'web')
            ->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('data.has_password', true)
            ->assertJsonPath('data.google_linked', true);
    }

    public function test_current_user_reports_a_passwordless_google_identity(): void
    {
        $user = User::factory()->create([
            'password' => null,
        ]);

        AuthIdentity::factory()->for($user)->create([
            'provider' => AuthProvider::Google,
        ]);

        $this->actingAs($user, 'web')
            ->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('data.has_password', false)
            ->assertJsonPath('data.google_linked', true);
    }
}
