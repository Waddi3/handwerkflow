<?php

declare(strict_types=1);

namespace App\Shared\Http\Responses;

use App\Shared\Http\Enums\ApiErrorCode;
use Illuminate\Http\JsonResponse;
use InvalidArgumentException;
use Symfony\Component\HttpFoundation\Response;

final class ApiResponse
{
    public static function success(
        mixed $data = null,
        ?string $message = null,
        int $status = Response::HTTP_OK,
    ): JsonResponse {
        if (
            $status < 200
            || $status >= 300
            || in_array($status, [204, 205], true)
        ) {
            throw new InvalidArgumentException(
                'Invalid HTTP status code for a JSON success response.'
            );
        }

        return response()->json([
            'success' => true,
            'message' => $message,
            'data' => $data,
        ], $status);
    }

    /**
     * @param  array<string, list<string>>|null  $errors
     * @param  array<string, string|string[]>  $headers
     */
    public static function error(
        ApiErrorCode $code,
        string $message,
        int $status = Response::HTTP_BAD_REQUEST,
        ?array $errors = null,
        array $headers = [],
    ): JsonResponse {
        if ($status < 400 || $status >= 600) {
            throw new InvalidArgumentException(
                'Invalid HTTP status code for an error response.'
            );
        }

        return response()->json([
            'success' => false,
            'message' => $message,
            'code' => $code->value,
            'errors' => $errors,
        ], $status, $headers);
    }

    public static function noContent(): Response
    {
        return response()->noContent();
    }
}
