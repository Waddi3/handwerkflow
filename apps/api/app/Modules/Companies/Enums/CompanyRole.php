<?php

namespace App\Modules\Companies\Enums;

enum CompanyRole: string
{
    case CompanyAdmin = 'company_admin';
    case Dispatcher = 'dispatcher';
    case Technician = 'technician';
}
