<?php

namespace App\Modules\Companies\Enums;

enum CompanyStatus: string
{
    case Active = 'active';
    case Suspended = 'suspended';
}
