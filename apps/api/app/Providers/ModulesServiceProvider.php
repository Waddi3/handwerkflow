<?php

declare(strict_types=1);

namespace App\Providers;

use Illuminate\Support\ServiceProvider;

final class ModulesServiceProvider extends ServiceProvider
{
    /**
     * The registered module service providers.
     *
     * @var list<class-string<ServiceProvider>>
     */
    private const MODULE_PROVIDERS = [];

    public function register(): void
    {
        foreach (self::MODULE_PROVIDERS as $provider) {
            $this->app->register($provider);
        }
    }
}
