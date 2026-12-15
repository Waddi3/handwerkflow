<?php

declare(strict_types=1);

namespace App\Modules\Companies\Models;

use App\Modules\Companies\Enums\InvitationNotificationStatus;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $company_id
 * @property string $email
 * @property string $public_id
 * @property list<string> $roles
 * @property bool $is_initial_admin
 * @property Carbon $expires_at
 * @property Carbon $last_issued_at
 * @property Carbon|null $accepted_at
 * @property Carbon|null $revoked_at
 * @property InvitationNotificationStatus $notification_status
 */
class CompanyInvitation extends Model
{
    use HasUlids;

    protected $fillable = [];

    protected $hidden = ['token_hash'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'roles' => 'array',
            'is_initial_admin' => 'boolean',
            'expires_at' => 'datetime',
            'last_issued_at' => 'datetime',
            'accepted_at' => 'datetime',
            'revoked_at' => 'datetime',
            'notification_status' => InvitationNotificationStatus::class,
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

    public function isUnresolved(): bool
    {
        return $this->accepted_at === null && $this->revoked_at === null;
    }

    public function isAcceptable(): bool
    {
        return $this->isUnresolved() && $this->expires_at->isFuture();
    }

    public function state(): string
    {
        return match (true) {
            $this->accepted_at !== null => 'accepted',
            $this->revoked_at !== null => 'revoked',
            ! $this->expires_at->isFuture() => 'expired',
            default => 'pending',
        };
    }
}
