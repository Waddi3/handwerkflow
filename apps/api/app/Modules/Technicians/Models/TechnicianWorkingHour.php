<?php

declare(strict_types=1);

namespace App\Modules\Technicians\Models;

use Illuminate\Database\Eloquent\Model;

class TechnicianWorkingHour extends Model
{
    protected $fillable = [];

    protected function casts(): array
    {
        return ['weekday' => 'integer'];
    }
}
