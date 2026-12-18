<?php

declare(strict_types=1);

namespace Tests\Feature\Settings;

use App\Models\User;
use App\Modules\Auth\Enums\AuthProvider;
use App\Modules\Auth\Models\AuthIdentity;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class PersonalSettingsTest extends TestCase
{
    use RefreshDatabase;

    private const PATH = '/api/v1/account/settings';

    public function test_personal_settings_require_authenticated_verified_account(): void
    {
        $this->getJson(self::PATH)->assertUnauthorized();
        $this->putJson(self::PATH.'/profile', [])->assertUnauthorized();
        $this->putJson(self::PATH.'/preferences', [])->assertUnauthorized();

        $unverified = User::factory()->unverified()->create();
        $this->actingAs($unverified, 'sanctum')->getJson(self::PATH)->assertForbidden();
        $this->putJson(self::PATH.'/profile', [])->assertForbidden();
        $this->putJson(self::PATH.'/preferences', [])->assertForbidden();
    }

    public function test_existing_accounts_have_unset_preferences_without_overriding_device_defaults(): void
    {
        $user = User::factory()->create();
        $this->actingAs($user, 'web')->getJson(self::PATH)
            ->assertOk()
            ->assertHeader('Cache-Control', 'no-store, private')
            ->assertJsonPath('data.id', $user->public_id)
            ->assertJsonPath('data.preferences.locale', null)
            ->assertJsonPath('data.preferences.theme', null)
            ->assertJsonMissingPath('data.password')
            ->assertJsonMissingPath('data.remember_token');

        $this->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('data.preferences.locale', null)
            ->assertJsonPath('data.preferences.theme', null);
    }

    public function test_profile_update_changes_only_current_users_names_and_not_credentials_or_privileges(): void
    {
        $user = User::factory()->create(['first_name' => 'Max', 'last_name' => 'Muster']);
        $other = User::factory()->create(['first_name' => 'Anna']);
        $email = $user->email;
        $password = $user->password;

        $this->actingAs($user, 'sanctum')->putJson(self::PATH.'/profile', [
            'first_name' => '  Waddi  ',
            'last_name' => 'Beispiel',
        ])->assertOk()
            ->assertJsonPath('data.full_name', 'Waddi Beispiel')
            ->assertJsonPath('data.email', $email)
            ->assertJsonPath('data.is_super_admin', false)
            ->assertJsonMissingPath('data.password');

        $user->refresh();
        $this->assertSame('Waddi', $user->first_name);
        $this->assertSame($email, $user->email);
        $this->assertSame($password, $user->password);
        $this->assertTrue($user->hasVerifiedEmail());
        $this->assertSame('Anna', $other->refresh()->first_name);
        $this->getJson('/api/v1/auth/me')->assertOk()->assertJsonPath('data.full_name', 'Waddi Beispiel');
    }

    public function test_passwordless_google_account_can_update_name_and_keep_google_identity(): void
    {
        $user = User::factory()->withoutPassword()->create();
        $identity = AuthIdentity::factory()->for($user)->create(['provider' => AuthProvider::Google]);

        $this->actingAs($user, 'web')->putJson(self::PATH.'/profile', [
            'first_name' => 'Alex',
            'last_name' => null,
        ])->assertOk()
            ->assertJsonPath('data.full_name', 'Alex')
            ->assertJsonPath('data.last_name', '')
            ->assertJsonPath('data.google_linked', true)
            ->assertJsonPath('data.has_password', false);

        $this->assertDatabaseHas('auth_identities', ['id' => $identity->getKey(), 'user_id' => $user->getKey()]);
        $this->assertNull($user->refresh()->password);
    }

    public function test_account_preferences_persist_and_are_exposed_on_session_refresh(): void
    {
        $user = User::factory()->create();
        $other = User::factory()->create();

        $this->actingAs($user, 'sanctum')->putJson(self::PATH.'/preferences', [
            'locale' => 'en',
            'theme' => 'dark',
        ])->assertOk()
            ->assertJsonPath('data.preferences.locale', 'en')
            ->assertJsonPath('data.preferences.theme', 'dark');

        $this->assertSame('en', $user->refresh()->preferred_locale);
        $this->assertSame('dark', $user->preferred_theme);

        $this->actingAs($user, 'sanctum')->getJson('/api/v1/auth/me')->assertOk()
            ->assertJsonPath('data.preferences.locale', 'en')
            ->assertJsonPath('data.preferences.theme', 'dark');

        $this->putJson(self::PATH.'/profile', [
            'first_name' => 'Updated',
            'last_name' => 'Name',
        ])->assertOk()->assertJsonPath('data.preferences.locale', 'en');

        $this->assertSame('en', $user->refresh()->preferred_locale);
        $this->assertSame('dark', $user->preferred_theme);
        $this->assertNull($other->refresh()->preferred_locale);
        $this->assertNull($other->preferred_theme);

        $this->putJson(self::PATH.'/preferences', [
            'locale' => 'de',
            'theme' => 'system',
        ])->assertOk()->assertJsonPath('data.preferences.theme', 'system');

        $this->putJson(self::PATH.'/preferences', [
            'locale' => null,
            'theme' => null,
        ])->assertOk()->assertJsonPath('data.preferences.locale', null)
            ->assertJsonPath('data.preferences.theme', null);
        $this->assertNull($user->refresh()->preferred_locale);
        $this->assertNull($user->preferred_theme);
    }

    public function test_invalid_fields_and_privilege_changes_are_rejected_without_mutation(): void
    {
        $user = User::factory()->create(['first_name' => 'Original']);
        $other = User::factory()->create();
        $this->actingAs($user, 'sanctum');

        $this->putJson(self::PATH.'/profile', [
            'first_name' => 'Changed',
            'last_name' => 'Name',
            'email' => 'other@example.test',
            'id' => $other->public_id,
            'is_super_admin' => true,
            'password' => 'NotAccepted',
        ])->assertUnprocessable()->assertJsonValidationErrors(['settings']);

        $this->putJson(self::PATH.'/profile', [
            'first_name' => '',
            'last_name' => str_repeat('a', 101),
        ])->assertUnprocessable()->assertJsonValidationErrors(['first_name', 'last_name']);

        $this->putJson(self::PATH.'/preferences', [
            'locale' => 'fr',
            'theme' => 'neon',
        ])->assertUnprocessable()->assertJsonValidationErrors(['locale', 'theme']);

        $this->putJson(self::PATH.'/preferences', ['locale' => 'de'])
            ->assertUnprocessable()->assertJsonValidationErrors(['theme']);

        $this->putJson(self::PATH.'/preferences', [
            'locale' => 'de',
            'theme' => 'system',
            'user_id' => $other->getKey(),
        ])->assertUnprocessable()->assertJsonValidationErrors(['settings']);

        $user->refresh();
        $this->assertSame('Original', $user->first_name);
        $this->assertFalse($user->isSuperAdmin());
        $this->assertNull($user->preferred_locale);
        $this->assertNull($user->preferred_theme);
    }

    public function test_database_rejects_unsupported_account_locale(): void
    {
        $user = User::factory()->create();
        $this->expectException(QueryException::class);
        DB::table('users')->where('id', $user->getKey())->update(['preferred_locale' => 'fr']);
    }

    public function test_database_rejects_unsupported_account_theme(): void
    {
        $user = User::factory()->create();
        $this->expectException(QueryException::class);
        DB::table('users')->where('id', $user->getKey())->update(['preferred_theme' => 'neon']);
    }
}
