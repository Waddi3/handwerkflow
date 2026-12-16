<?php

declare(strict_types=1);

namespace App\Modules\ServiceRequests\Models;

use App\Modules\Companies\Models\Company;
use App\Modules\Customers\Models\Customer;
use App\Modules\Customers\Models\CustomerAddress;
use App\Modules\ServiceRequests\Enums\ServiceRequestStatus;
use App\Modules\WorkOrders\Models\WorkOrder;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property ServiceRequestStatus $status
 * @property ServiceRequestStatus|null $held_from_status
 */
class ServiceRequest extends Model
{
    use HasUlids;

    protected $fillable = [];

    protected $attributes = ['status' => 'new'];

    protected $hidden = ['tracking_token_hash', 'submission_key_hash', 'submission_fingerprint'];

    protected function casts(): array
    {
        return [
            'status' => ServiceRequestStatus::class,
            'held_from_status' => ServiceRequestStatus::class,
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

    /** @return BelongsTo<Company, $this> */
    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class);
    }

    /** @return BelongsTo<Customer, $this> */
    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }

    /** @return BelongsTo<CustomerAddress, $this> */
    public function customerAddress(): BelongsTo
    {
        return $this->belongsTo(CustomerAddress::class);
    }

    /** @return HasMany<WorkOrder, $this> */
    public function workOrders(): HasMany
    {
        return $this->hasMany(WorkOrder::class);
    }

    /** @return HasMany<ServiceRequestStatusEvent, $this> */
    public function statusEvents(): HasMany
    {
        return $this->hasMany(ServiceRequestStatusEvent::class)->orderBy('id');
    }
}
