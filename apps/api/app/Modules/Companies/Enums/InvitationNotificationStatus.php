<?php

declare(strict_types=1);

namespace App\Modules\Companies\Enums;

enum InvitationNotificationStatus: string
{
    case Pending = 'pending';
    case Requested = 'requested';
    case Failed = 'failed';
}
