<?php

declare(strict_types=1);

namespace App\Modules\WorkReports\Enums;

enum WorkReportOutcome: string
{
    case Progress = 'progress';
    case Completed = 'completed';
}
