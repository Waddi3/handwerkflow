<?php

declare(strict_types=1);

namespace App\Modules\Scheduling\Support;

use DateTimeImmutable;
use DateTimeZone;
use Illuminate\Validation\ValidationException;

final class AppointmentTime
{
    // PHP's normal local parser silently normalizes missing wall-clock times
    // and chooses one side of ambiguous DST folds. Reject both instead.
    public static function local(string $value, string $timezone, string $field): DateTimeImmutable
    {
        $utc = new DateTimeZone('UTC');
        $wall = DateTimeImmutable::createFromFormat('!Y-m-d\TH:i', $value, $utc);

        if ($wall === false || $wall->format('Y-m-d\TH:i') !== $value || (int) $wall->format('Y') < 1) {
            throw ValidationException::withMessages([$field => ['Invalid local date and time.']]);
        }

        $zone = new DateTimeZone($timezone);
        $stamp = $wall->getTimestamp();
        $transitions = $zone->getTransitions($stamp - 172800, $stamp + 172800);
        $offsets = array_unique(array_column($transitions ?: [['offset' => $zone->getOffset($wall)]], 'offset'));
        $matches = [];

        foreach ($offsets as $offset) {
            $candidate = $wall->setTimestamp($stamp - $offset)->setTimezone($zone);
            if ($candidate->format('Y-m-d\TH:i') === $value) {
                $matches[] = $candidate;
            }
        }

        if (count($matches) !== 1) {
            throw ValidationException::withMessages([$field => ['This local time is ambiguous or does not exist in the selected timezone.']]);
        }

        return $matches[0];
    }

    public static function utc(DateTimeImmutable $time): string
    {
        return $time->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s');
    }

    public static function iso(mixed $value): string
    {
        return str_replace(' ', 'T', substr((string) $value, 0, 19)).'Z';
    }

    public static function wall(mixed $value): string
    {
        return str_replace(' ', 'T', substr((string) $value, 0, 16));
    }

    /**
     * @param  list<array{weekday: int, starts_at: string, ends_at: string}>  $windows
     */
    public static function covered(string $start, string $end, array $windows): bool
    {
        $day = DateTimeImmutable::createFromFormat('!Y-m-d', substr($start, 0, 10), new DateTimeZone('UTC'));
        if ($day === false || substr($start, 0, 10) !== substr($end, 0, 10)) {
            return false;
        }

        $weekday = (int) $day->format('N');
        $cursor = substr($start, 11, 5);
        $until = substr($end, 11, 5);
        if ($cursor >= $until) {
            return false;
        }

        usort($windows, static fn (array $a, array $b): int => [$a['weekday'], $a['starts_at']] <=> [$b['weekday'], $b['starts_at']]);
        foreach ($windows as $window) {
            if ($window['weekday'] !== $weekday || $window['ends_at'] <= $cursor) {
                continue;
            }

            if ($window['starts_at'] > $cursor) {
                return false;
            }

            $cursor = $window['ends_at'];
            if ($cursor >= $until) {
                return true;
            }
        }

        return false;
    }
}
