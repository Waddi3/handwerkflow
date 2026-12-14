<?php

namespace App\Modules\Auth\Models;

use App\Models\User;
use App\Modules\Auth\Enums\AuthProvider;
use Database\Factories\AuthIdentityFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property AuthProvider $provider
 */
class AuthIdentity extends Model
{
    /** @use HasFactory<AuthIdentityFactory> */
    use HasFactory;

    protected $fillable = [];

    protected function casts(): array
    {
        return [
            'provider' => AuthProvider::class,
        ];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    protected static function newFactory(): AuthIdentityFactory
    {
        return AuthIdentityFactory::new();
    }
}
