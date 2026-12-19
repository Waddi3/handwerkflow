<?php

declare(strict_types=1);
use Illuminate\Support\ServiceProvider;

arch('shared components do not depend on business modules')
    ->expect('App\Shared')
    ->not->toUse('App\Modules');

arch('application code does not use debugging functions')
    ->expect('App')
    ->not->toUse([
        'dd',
        'dump',
        'var_dump',
        'print_r',
    ]);

arch('shared controllers use the controller naming convention')
    ->expect('App\Shared\Http\Controllers')
    ->toHaveSuffix('Controller');

arch('shared enums are PHP enums')
    ->expect('App\Shared\Http\Enums')
    ->toBeEnums();

arch('application service providers extend the Laravel service provider')
    ->expect('App\Providers')
    ->toExtend(ServiceProvider::class);

arch('dashboard controller does not depend on work order authorization helpers')
    ->expect('App\Modules\Dashboard\Http\Controllers\DashboardController')
    ->not->toUse('App\Modules\WorkOrders\Support\WorkOrderAccess');

arch('notifications do not depend on work order authorization helpers')
    ->expect('App\Modules\Notifications')
    ->not->toUse('App\Modules\WorkOrders\Support\WorkOrderAccess');
