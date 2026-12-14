<?php

namespace App\Modules\Companies\Models;

use App\Modules\Companies\Enums\CompanyRole;
use Database\Factories\CompanyMembershipRoleFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property CompanyRole $role
 */
class CompanyMembershipRole extends Model
{
    /** @use HasFactory<CompanyMembershipRoleFactory> */
    use HasFactory;

    protected $fillable = [];

    protected static function newFactory(): CompanyMembershipRoleFactory
    {
        return CompanyMembershipRoleFactory::new();
    }

    protected function casts(): array
    {
        return [
            'role' => CompanyRole::class,
        ];
    }

    /**
     * @return BelongsTo<CompanyMembership, $this>
     */
    public function membership(): BelongsTo
    {
        return $this->belongsTo(
            CompanyMembership::class,
            'company_membership_id'
        );
    }
}
