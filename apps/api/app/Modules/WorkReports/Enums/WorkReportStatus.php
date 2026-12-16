<?php

declare(strict_types=1);

namespace App\Modules\WorkReports\Enums;

enum WorkReportStatus: string
{
    case Draft = 'draft';
    case Submitted = 'submitted';
    case ChangesRequested = 'changes_requested';
    case Approved = 'approved';
    case Voided = 'voided';
}
