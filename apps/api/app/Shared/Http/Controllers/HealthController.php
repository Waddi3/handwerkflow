<?php

declare(strict_types=1);

namespace App\Shared\Http\Controllers;

use App\Shared\Http\Enums\ApiErrorCode;
use App\Shared\Http\Responses\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use PDOException;
use Symfony\Component\HttpFoundation\Response;

final class HealthController
{
    public function __invoke(): JsonResponse
    {
        try {
            DB::connection()->select('SELECT 1');
        } catch (PDOException $exception) {
            report($exception);

            return ApiResponse::error(
                code: ApiErrorCode::SERVICE_UNAVAILABLE,
                message: __('The service is temporarily unavailable.'),
                status: Response::HTTP_SERVICE_UNAVAILABLE,
            );
        }

        return ApiResponse::success(
            data: [
                'status' => 'healthy',
                'checks' => [
                    'application' => 'up',
                    'database' => 'up',
                ],
            ],
        );
    }
}
