<?php

declare(strict_types=1);

namespace App\Modules\WorkOrders\Enums;

enum WorkOrderStatus: string
{
    case Unassigned = 'unassigned';
    case Assigned = 'assigned';
    case InProgress = 'in_progress';
    case OnHold = 'on_hold';
    case Completed = 'completed';
    case Cancelled = 'cancelled';
}
