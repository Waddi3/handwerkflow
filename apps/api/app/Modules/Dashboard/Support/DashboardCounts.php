<?php

declare(strict_types=1);

namespace App\Modules\Dashboard\Support;

use Illuminate\Database\Query\Builder;

final class DashboardCounts
{
    /**
     * Aggregate all statuses in a single query. Missing statuses always return zero.
     *
     * @param  list<string>  $statuses
     * @return array<string, int>
     */
    public static function statuses(Builder $query, array $statuses): array
    {
        $totals = (clone $query)->selectRaw('status, COUNT(*) AS total')
            ->groupBy('status')->pluck('total', 'status');
        $result = [];
        foreach ($statuses as $status) {
            $value = $totals->get($status, 0);
            $result[$status] = is_numeric($value) ? (int) $value : 0;
        }

        return $result;
    }
}
