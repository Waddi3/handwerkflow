<?php

declare(strict_types=1);

namespace App\Modules\ServiceRequests\Models;

use App\Models\User;
use App\Modules\ServiceRequests\Enums\ServiceRequestStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property Carbon|null $created_at
 * @property ServiceRequestStatus|null $from_status
 * @property ServiceRequestStatus $to_status
 * @property Carbon|null $expected_resume_date
 */
class ServiceRequestStatusEvent extends Model
{
    protected $fillable = [];

    protected function casts(): array
    {
        return [
            'from_status' => ServiceRequestStatus::class,
            'to_status' => ServiceRequestStatus::class,
            'expected_resume_date' => 'date',
        ];
    }

    /** @return BelongsTo<ServiceRequest, $this> */
    public function serviceRequest(): BelongsTo
    {
        return $this->belongsTo(ServiceRequest::class);
    }

    /** @return BelongsTo<User, $this> */
    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_id');
    }
}
