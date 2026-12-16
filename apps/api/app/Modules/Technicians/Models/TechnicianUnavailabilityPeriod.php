<?php

declare(strict_types=1);

namespace App\Modules\Technicians\Models;

use App\Modules\Technicians\Enums\UnavailabilityKind;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property UnavailabilityKind $kind
 * @property Carbon|null $cancelled_at
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class TechnicianUnavailabilityPeriod extends Model
{
    use HasUlids;

    protected $fillable = [];

    protected function casts(): array
    {
        return [
            'kind' => UnavailabilityKind::class,
            'cancelled_at' => 'datetime',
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
}
