<?php

declare(strict_types=1);

namespace App\Modules\Technicians\Enums;

enum UnavailabilityKind: string
{
    case Leave = 'leave';
    case Training = 'training';
    case Unavailable = 'unavailable';
}
