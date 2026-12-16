<?php

declare(strict_types=1);

namespace App\Modules\Technicians\Models;

use App\Modules\Companies\Models\CompanyMembership;
use App\Modules\Technicians\Enums\TechnicianStatus;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property TechnicianStatus $status
 * @property list<string> $skills
 * @property Carbon|null $deactivated_at
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class TechnicianProfile extends Model
{
    use HasUlids;

    protected $fillable = [];

    protected $attributes = [
        'status' => 'active',
        'skills' => '[]',
        'timezone' => 'Europe/Berlin',
    ];

    protected function casts(): array
    {
        return [
            'status' => TechnicianStatus::class,
            'skills' => 'array',
            'deactivated_at' => 'datetime',
        ];
    }

    /** @return list<string> */
    public function uniqueIds(): array
    {
        return ['public_id'];
    }

    public function getRouteKeyName(): string
    {
        return 'public_id';
    }

    /** @return BelongsTo<CompanyMembership, $this> */
    public function membership(): BelongsTo
    {
        return $this->belongsTo(CompanyMembership::class, 'company_membership_id');
    }

    /** @return HasMany<TechnicianWorkingHour, $this> */
    public function workingHours(): HasMany
    {
        return $this->hasMany(TechnicianWorkingHour::class)->orderBy('weekday')->orderBy('starts_at');
    }

    /** @return HasMany<TechnicianUnavailabilityPeriod, $this> */
    public function unavailability(): HasMany
    {
        return $this->hasMany(TechnicianUnavailabilityPeriod::class);
    }

    public function isActive(): bool
    {
        return $this->status === TechnicianStatus::Active;
    }
}
