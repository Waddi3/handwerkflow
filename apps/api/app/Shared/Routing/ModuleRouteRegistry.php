<?php

declare(strict_types=1);

namespace App\Shared\Routing;

final class ModuleRouteRegistry
{
    public static function registerV1(): void
    {
        require app_path('Modules/Users/Routes/v1.php');
        require app_path('Modules/Companies/Routes/v1.php');
        require app_path('Modules/Customers/Routes/v1.php');
        require app_path('Modules/ServiceRequests/Routes/v1.php');
        require app_path('Modules/WorkOrders/Routes/v1.php');
        require app_path('Modules/Technicians/Routes/v1.php');
        require app_path('Modules/Scheduling/Routes/v1.php');
        require app_path('Modules/WorkReports/Routes/v1.php');
        require app_path('Modules/WorkReports/Routes/attachments.php');
        require app_path('Modules/Dashboard/Routes/v1.php');
        require app_path('Modules/Notifications/Routes/v1.php');
    }
}
