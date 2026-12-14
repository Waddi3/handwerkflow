<?php

use App\Modules\Auth\Providers\AuthServiceProvider;
use App\Providers\AppServiceProvider;
use App\Providers\ModulesServiceProvider;

return [
    AppServiceProvider::class,
    ModulesServiceProvider::class,
    AuthServiceProvider::class,
];
