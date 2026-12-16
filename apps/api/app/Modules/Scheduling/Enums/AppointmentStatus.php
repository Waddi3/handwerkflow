<?php

declare(strict_types=1);

namespace App\Modules\Scheduling\Enums;

enum AppointmentStatus: string
{
    case Scheduled = 'scheduled';
    case Cancelled = 'cancelled';
}
