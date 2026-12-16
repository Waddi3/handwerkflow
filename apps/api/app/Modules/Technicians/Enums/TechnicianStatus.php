<?php

declare(strict_types=1);

namespace App\Modules\Technicians\Enums;

enum TechnicianStatus: string
{
    case Active = 'active';
    case Inactive = 'inactive';
}
