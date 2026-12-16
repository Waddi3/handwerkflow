<?php

declare(strict_types=1);

namespace App\Modules\WorkOrders\Models;

use App\Modules\Companies\Models\CompanyMembership;
use App\Modules\ServiceRequests\Models\ServiceRequest;
use App\Modules\WorkOrders\Enums\WorkOrderStatus;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property WorkOrderStatus $status
 * @property WorkOrderStatus|null $held_from_status
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class WorkOrder extends Model
{
    use HasUlids;

    protected $fillable = [];

    protected $attributes = ['status' => 'unassigned'];

    protected function casts(): array
    {
        return [
            'status' => WorkOrderStatus::class,
            'held_from_status' => WorkOrderStatus::class,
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

    /** @return BelongsTo<ServiceRequest, $this> */
    public function serviceRequest(): BelongsTo
    {
        return $this->belongsTo(ServiceRequest::class);
    }

    /** @return BelongsTo<CompanyMembership, $this> */
    public function assignedMembership(): BelongsTo
    {
        return $this->belongsTo(CompanyMembership::class, 'assigned_membership_id');
    }

    /** @return HasMany<WorkOrderEvent, $this> */
    public function events(): HasMany
    {
        return $this->hasMany(WorkOrderEvent::class)->orderBy('id');
    }
}
