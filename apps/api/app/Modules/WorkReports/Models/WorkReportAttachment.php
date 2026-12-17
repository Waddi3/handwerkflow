<?php

declare(strict_types=1);

namespace App\Modules\WorkReports\Models;

use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property string $public_id
 * @property string $category
 * @property string $original_name
 * @property string $mime_type
 * @property int $size_bytes
 * @property string $sha256
 * @property string $storage_key
 * @property int $added_version
 * @property int|null $removed_version
 * @property Carbon|null $removed_at
 * @property Carbon|null $created_at
 */
class WorkReportAttachment extends Model
{
    use HasUlids;

    protected $fillable = [];

    protected function casts(): array
    {
        return [
            'size_bytes' => 'integer',
            'added_version' => 'integer',
            'removed_version' => 'integer',
            'removed_at' => 'datetime',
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
}
