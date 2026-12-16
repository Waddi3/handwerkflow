<?php

declare(strict_types=1);

namespace App\Modules\WorkOrders\Models;

use App\Models\User;
use App\Modules\Companies\Models\CompanyMembership;
use App\Modules\WorkOrders\Enums\WorkOrderStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property WorkOrderStatus|null $from_status
 * @property WorkOrderStatus $to_status
 * @property Carbon|null $expected_resume_date
 * @property Carbon|null $created_at
 */
class WorkOrderEvent extends Model
{
    protected $fillable = [];

    protected function casts(): array
    {
        return [
            'from_status' => WorkOrderStatus::class,
            'to_status' => WorkOrderStatus::class,
            'expected_resume_date' => 'date',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return BelongsTo<CompanyMembership, $this> */
    public function previousMembership(): BelongsTo
    {
        return $this->belongsTo(CompanyMembership::class, 'previous_membership_id');
    }

    /** @return BelongsTo<CompanyMembership, $this> */
    public function assignedMembership(): BelongsTo
    {
        return $this->belongsTo(CompanyMembership::class, 'assigned_membership_id');
    }
}
