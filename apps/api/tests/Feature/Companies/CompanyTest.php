<?php

use App\Modules\Companies\Enums\CompanyStatus;
use App\Modules\Companies\Models\Company;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

uses(RefreshDatabase::class);

it('creates an active company', function () {
    $company = Company::factory()->create();

    expect($company->exists)->toBeTrue()
        ->and($company->status)->toBe(CompanyStatus::Active)
        ->and($company->isActive())->toBeTrue()
        ->and($company->isSuspended())->toBeFalse()
        ->and($company->country_code)->toBe('DE');
});

it('generates a public ULID automatically', function () {
    $company = Company::factory()->create();

    expect(Str::isUlid($company->public_id))->toBeTrue()
        ->and($company->getKey())->toBeInt()
        ->and($company->getIncrementing())->toBeTrue();
});

it('generates unique public identifiers', function () {
    $first = Company::factory()->create();
    $second = Company::factory()->create();

    expect($first->public_id)->not->toBe($second->public_id);
});

it('uses the public identifier for route model binding', function () {
    $company = Company::factory()->create();

    expect($company->getRouteKeyName())->toBe('public_id')
        ->and($company->getRouteKey())->toBe($company->public_id);
});

it('creates a suspended company with suspension metadata', function () {
    $company = Company::factory()->suspended()->create();

    expect($company->status)->toBe(CompanyStatus::Suspended)
        ->and($company->isSuspended())->toBeTrue()
        ->and($company->isActive())->toBeFalse()
        ->and($company->suspended_at)->not->toBeNull()
        ->and($company->suspension_reason)->not->toBeNull()
        ->and($company->suspendedBy)->not->toBeNull();
});

it('protects sensitive fields from mass assignment', function () {
    $company = new Company;

    foreach ([
        'status',
        'public_id',
        'suspended_at',
        'suspended_by',
        'suspension_reason',
    ] as $attribute) {
        expect($company->isFillable($attribute))->toBeFalse();
    }
});

it('rejects duplicate company slugs', function () {
    $company = Company::factory()->create();

    expect(fn () => Company::factory()->create([
        'slug' => $company->slug,
    ]))->toThrow(QueryException::class);
});

it('rejects duplicate public identifiers', function () {
    $company = Company::factory()->create();

    expect(fn () => Company::factory()->create([
        'public_id' => $company->public_id,
    ]))->toThrow(QueryException::class);
});

it('rejects invalid company statuses at database level', function () {
    $company = Company::factory()->create();

    expect(fn () => DB::table('companies')
        ->where('id', $company->id)
        ->update(['status' => 'invalid']))
        ->toThrow(QueryException::class);
});
