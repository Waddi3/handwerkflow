<?php

declare(strict_types=1);

use App\Providers\ModulesServiceProvider;

it('registers the central module service provider', function () {
    expect(app()->getLoadedProviders())
        ->toHaveKey(ModulesServiceProvider::class, true);
});
