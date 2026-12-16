<?php

declare(strict_types=1);

namespace App\Modules\WorkReports\Models;

use App\Models\User;
use App\Modules\Companies\Models\CompanyMembership;
use App\Modules\WorkOrders\Models\WorkOrder;
use App\Modules\WorkReports\Enums\WorkReportOutcome;
use App\Modules\WorkReports\Enums\WorkReportStatus;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property WorkReportStatus $status
 * @property WorkReportOutcome $outcome
 * @property int $version
 * @property string $summary
 * @property string|null $notes
 * @property list<array{date: string, kind: string, minutes: int, description: string|null}> $time_entries
 * @property list<array{description: string, quantity: string, unit: string}> $materials
 * @property int $total_minutes
 * @property Carbon|null $submitted_at
 * @property Carbon|null $reviewed_at
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property string|null $review_reason
 */
class WorkReport extends Model
{
    use HasUlids;

    protected $fillable = [];

    protected $attributes = ['status' => 'draft', 'version' => 1, 'total_minutes' => 0];

    protected function casts(): array
    {
        return [
            'status' => WorkReportStatus::class,
            'outcome' => WorkReportOutcome::class,
            'version' => 'integer',
            'time_entries' => 'array',
            'materials' => 'array',
            'total_minutes' => 'integer',
            'submitted_at' => 'datetime',
            'reviewed_at' => 'datetime',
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

    /** @return BelongsTo<CompanyMembership, $this> */
    public function technician(): BelongsTo
    {
        return $this->belongsTo(CompanyMembership::class, 'technician_membership_id');
    }

    /** @return BelongsTo<User, $this> */
    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    /** @return HasMany<WorkReportEvent, $this> */
    public function events(): HasMany
    {
        return $this->hasMany(WorkReportEvent::class)->orderBy('id');
    }
}
