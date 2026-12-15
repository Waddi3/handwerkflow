<?php

declare(strict_types=1);

namespace App\Modules\Customers\Models;

use App\Modules\Companies\Models\Company;
use App\Modules\Customers\Enums\CustomerType;
use Database\Factories\CustomerFactory;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property CustomerType $type
 * @property Carbon|null $archived_at
 */
class Customer extends Model
{
    /** @use HasFactory<CustomerFactory> */
    use HasFactory, HasUlids;

    protected $fillable = [];

    protected function casts(): array
    {
        return [
            'type' => CustomerType::class,
            'archived_at' => 'datetime',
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

    protected static function newFactory(): CustomerFactory
    {
        return CustomerFactory::new();
    }

    /** @return BelongsTo<Company, $this> */
    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class);
    }

    /** @return HasMany<CustomerAddress, $this> */
    public function addresses(): HasMany
    {
        return $this->hasMany(CustomerAddress::class);
    }

    public function isArchived(): bool
    {
        return $this->archived_at !== null;
    }

    public function displayName(): string
    {
        if ($this->type === CustomerType::Business) {
            return (string) $this->business_name;
        }

        return trim($this->first_name.' '.$this->last_name);
    }
}
