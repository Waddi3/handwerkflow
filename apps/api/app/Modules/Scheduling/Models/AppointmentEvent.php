<?php

declare(strict_types=1);

namespace App\Modules\Scheduling\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property array<string, mixed>|null $previous
 * @property array<string, mixed> $current
 * @property Carbon|null $created_at
 */
class AppointmentEvent extends Model
{
    protected $fillable = [];

    protected function casts(): array
    {
        return ['previous' => 'array', 'current' => 'array'];
    }

    /** @return BelongsTo<User, $this> */
    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_id');
    }
}
