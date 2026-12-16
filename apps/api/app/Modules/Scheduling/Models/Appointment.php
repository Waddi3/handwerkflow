<?php

declare(strict_types=1);

namespace App\Modules\Scheduling\Models;

use App\Modules\Scheduling\Enums\AppointmentStatus;
use App\Modules\Technicians\Models\TechnicianProfile;
use App\Modules\WorkOrders\Models\WorkOrder;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property AppointmentStatus $status
 * @property bool $shared_with_customer
 * @property Carbon|null $cancelled_at
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class Appointment extends Model
{
    use HasUlids;

    protected $fillable = [];

    protected $attributes = ['status' => 'scheduled', 'shared_with_customer' => false];

    protected function casts(): array
    {
        return [
            'status' => AppointmentStatus::class,
            'shared_with_customer' => 'boolean',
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

    /** @return BelongsTo<WorkOrder, $this> */
    public function workOrder(): BelongsTo
    {
        return $this->belongsTo(WorkOrder::class);
    }

    /** @return BelongsTo<TechnicianProfile, $this> */
    public function technician(): BelongsTo
    {
        return $this->belongsTo(TechnicianProfile::class, 'technician_profile_id');
    }

    /** @return HasMany<AppointmentEvent, $this> */
    public function events(): HasMany
    {
        return $this->hasMany(AppointmentEvent::class)->orderBy('id');
    }

    public function isOpen(): bool
    {
        return $this->status === AppointmentStatus::Scheduled
            && (string) $this->getRawOriginal('ends_at') > now('UTC')->format('Y-m-d H:i:s');
    }
}
