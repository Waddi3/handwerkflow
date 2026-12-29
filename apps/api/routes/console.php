<?php

use App\Demo\Sandbox;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('demo:purge', function (): void {
    Sandbox::purge();
})->purpose('Remove expired visits from the isolated demo database');

if (Sandbox::active()) {
    Schedule::command('demo:purge')->everyMinute()->withoutOverlapping(5);
}
