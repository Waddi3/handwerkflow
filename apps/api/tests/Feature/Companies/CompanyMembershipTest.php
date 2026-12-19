<?php

use App\Models\User;
use App\Modules\Companies\Enums\CompanyRole;
use App\Modules\Companies\Enums\MembershipStatus;
use App\Modules\Companies\Models\Company;
use App\Modules\Companies\Models\CompanyMembership;
use App\Modules\Companies\Models\CompanyMembershipRole;
use App\Modules\Companies\Support\CompanyAccess;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

uses(RefreshDatabase::class);

it('creates an active company membership', function () {
    $membership = CompanyMembership::factory()->create();

    expect($membership->exists)->toBeTrue()
        ->and($membership->status)->toBe(MembershipStatus::Active)
        ->and($membership->isActive())->toBeTrue()
        ->and($membership->isInactive())->toBeFalse();
});

it('creates an inactive company membership', function () {
    $membership = CompanyMembership::factory()
        ->inactive()
        ->create();

    expect($membership->status)->toBe(MembershipStatus::Inactive)
        ->and($membership->isInactive())->toBeTrue()
        ->and($membership->isActive())->toBeFalse();
});

it('generates a membership public ULID automatically', function () {
    $membership = CompanyMembership::factory()->create();

    expect(Str::isUlid($membership->public_id))->toBeTrue()
        ->and($membership->getKey())->toBeInt()
        ->and($membership->getIncrementing())->toBeTrue()
        ->and($membership->getRouteKeyName())->toBe('public_id');
});

it('belongs to a company and a user', function () {
    $company = Company::factory()->create();
    $user = User::factory()->create();

    $membership = CompanyMembership::factory()->create([
        'company_id' => $company->id,
        'user_id' => $user->id,
    ]);

    expect($membership->company->is($company))->toBeTrue()
        ->and($membership->user->is($user))->toBeTrue()
        ->and($company->memberships()->count())->toBe(1);
});

it('allows a user to belong to multiple companies', function () {
    $user = User::factory()->create();

    $first = CompanyMembership::factory()->create([
        'user_id' => $user->id,
    ]);

    $second = CompanyMembership::factory()->create([
        'user_id' => $user->id,
    ]);

    expect($first->user_id)->toBe($second->user_id)
        ->and($first->company_id)->not->toBe($second->company_id);
});

it('allows multiple users to belong to the same company', function () {
    $company = Company::factory()->create();

    CompanyMembership::factory()->count(3)->create([
        'company_id' => $company->id,
    ]);

    expect($company->memberships()->count())->toBe(3);
});

it('rejects duplicate memberships within the same company', function () {
    $membership = CompanyMembership::factory()->create();

    expect(fn () => CompanyMembership::factory()->create([
        'company_id' => $membership->company_id,
        'user_id' => $membership->user_id,
    ]))->toThrow(QueryException::class);
});

it('allows multiple roles within one membership', function () {
    $membership = CompanyMembership::factory()->create();

    CompanyMembershipRole::factory()->companyAdmin()->create([
        'company_membership_id' => $membership->id,
    ]);

    CompanyMembershipRole::factory()->technician()->create([
        'company_membership_id' => $membership->id,
    ]);

    $roles = $membership->roles->pluck('role');

    expect($roles)->toHaveCount(2)
        ->and($roles)->toContain(CompanyRole::CompanyAdmin)
        ->and($roles)->toContain(CompanyRole::Technician);
});

it('keeps roles separate across company memberships', function () {
    $user = User::factory()->create();

    $first = CompanyMembership::factory()->create([
        'user_id' => $user->id,
    ]);

    $second = CompanyMembership::factory()->create([
        'user_id' => $user->id,
    ]);

    CompanyMembershipRole::factory()->companyAdmin()->create([
        'company_membership_id' => $first->id,
    ]);

    CompanyMembershipRole::factory()->dispatcher()->create([
        'company_membership_id' => $second->id,
    ]);

    expect($first->roles->pluck('role')->all())
        ->toBe([CompanyRole::CompanyAdmin])
        ->and($second->roles->pluck('role')->all())
        ->toBe([CompanyRole::Dispatcher]);
});

it('rejects duplicate roles within a membership', function () {
    $membership = CompanyMembership::factory()->create();

    CompanyMembershipRole::factory()->technician()->create([
        'company_membership_id' => $membership->id,
    ]);

    expect(fn () => CompanyMembershipRole::factory()
        ->technician()
        ->create([
            'company_membership_id' => $membership->id,
        ]))->toThrow(QueryException::class);
});

it('rejects invalid membership statuses at database level', function () {
    $membership = CompanyMembership::factory()->create();

    expect(fn () => DB::table('company_memberships')
        ->where('id', $membership->id)
        ->update(['status' => 'invalid']))
        ->toThrow(QueryException::class);
});

it('rejects invalid company roles at database level', function () {
    $role = CompanyMembershipRole::factory()->create();

    expect(fn () => DB::table('company_membership_roles')
        ->where('id', $role->id)
        ->update(['role' => 'super_admin']))
        ->toThrow(QueryException::class);
});

it('protects membership fields from mass assignment', function () {
    $membership = new CompanyMembership;

    foreach ([
        'company_id',
        'user_id',
        'status',
        'public_id',
    ] as $attribute) {
        expect($membership->isFillable($attribute))->toBeFalse();
    }
});

it('protects membership role fields from mass assignment', function () {
    $role = new CompanyMembershipRole;

    expect($role->isFillable('company_membership_id'))->toBeFalse()
        ->and($role->isFillable('role'))->toBeFalse();
});

it('prevents deleting a company that has memberships', function () {
    $membership = CompanyMembership::factory()->create();

    expect(fn () => $membership->company->delete())
        ->toThrow(QueryException::class);
});

it('prevents deleting a user that has memberships', function () {
    $membership = CompanyMembership::factory()->create();

    expect(fn () => $membership->user->delete())
        ->toThrow(QueryException::class);
});

it('cascades role deletion when a membership is deleted', function () {
    $membership = CompanyMembership::factory()->create();

    CompanyMembershipRole::factory()->companyAdmin()->create([
        'company_membership_id' => $membership->id,
    ]);

    CompanyMembershipRole::factory()->technician()->create([
        'company_membership_id' => $membership->id,
    ]);

    $membershipId = $membership->id;

    $membership->delete();

    expect(CompanyMembershipRole::query()
        ->where('company_membership_id', $membershipId)
        ->count())->toBe(0);
});

it('belongs to the correct membership', function () {
    $membership = CompanyMembership::factory()->create();

    $role = CompanyMembershipRole::factory()->create([
        'company_membership_id' => $membership->id,
    ]);

    expect($role->membership->is($membership))->toBeTrue();
});

it('retrieves all memberships belonging to a user', function () {
    $user = User::factory()->create();

    CompanyMembership::factory()->count(2)->create([
        'user_id' => $user->id,
    ]);

    CompanyMembership::factory()->inactive()->create([
        'user_id' => $user->id,
    ]);

    CompanyMembership::factory()->create();

    expect($user->memberships()->count())->toBe(3);
});

it('retrieves only active memberships belonging to a user', function () {
    $user = User::factory()->create();

    $active = CompanyMembership::factory()->create([
        'user_id' => $user->id,
    ]);

    CompanyMembership::factory()->inactive()->create([
        'user_id' => $user->id,
    ]);

    CompanyMembership::factory()->create();

    $memberships = $user->activeMemberships()->get();

    expect($memberships)->toHaveCount(1)
        ->and($memberships->first()->is($active))->toBeTrue();
});

it('returns no memberships for a user without company access', function () {
    $user = User::factory()->create();

    expect($user->memberships()->count())->toBe(0)
        ->and($user->activeMemberships()->count())->toBe(0);
});

it('loads user memberships with their companies and roles', function () {
    $user = User::factory()->create();

    $membership = CompanyMembership::factory()->create([
        'user_id' => $user->id,
    ]);

    CompanyMembershipRole::factory()->companyAdmin()->create([
        'company_membership_id' => $membership->id,
    ]);

    $result = $user->activeMemberships()
        ->with(['company', 'roles'])
        ->firstOrFail();

    expect($result->is($membership))->toBeTrue()
        ->and($result->relationLoaded('company'))->toBeTrue()
        ->and($result->relationLoaded('roles'))->toBeTrue()
        ->and($result->roles->pluck('role')->all())
        ->toBe([CompanyRole::CompanyAdmin]);
});

it('classifies operational roles without granting technician access to managers', function (array $roles, bool $manager, bool $technician) {
    $membership = CompanyMembership::factory()->create();

    foreach ($roles as $role) {
        CompanyMembershipRole::factory()->create([
            'company_membership_id' => $membership->id,
            'role' => $role,
        ]);
    }

    $membership->load('roles');

    expect(CompanyAccess::manager($membership))->toBe($manager)
        ->and(CompanyAccess::technician($membership))->toBe($technician);
})->with([
    'no roles' => [[], false, false],
    'administrator' => [[CompanyRole::CompanyAdmin], true, false],
    'dispatcher' => [[CompanyRole::Dispatcher], true, false],
    'technician' => [[CompanyRole::Technician], false, true],
    'dual role' => [[CompanyRole::Dispatcher, CompanyRole::Technician], true, true],
]);
