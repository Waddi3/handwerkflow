<?php

declare(strict_types=1);

namespace App\Modules\ServiceRequests\Enums;

enum ServiceRequestStatus: string
{
    case NewRequest = 'new';
    case UnderReview = 'under_review';
    case Accepted = 'accepted';
    case InProgress = 'in_progress';
    case OnHold = 'on_hold';
    case Resolved = 'resolved';
    case Closed = 'closed';
    case Rejected = 'rejected';
    case Cancelled = 'cancelled';

    public function isEditable(): bool
    {
        return in_array($this, [self::NewRequest, self::UnderReview], true);
    }
}
