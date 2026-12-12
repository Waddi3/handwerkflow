<?php

declare(strict_types=1);

namespace App\Shared\Http\Exceptions;

use App\Shared\Http\Enums\ApiErrorCode;
use App\Shared\Http\Responses\ApiResponse;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\JsonResponse;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Throwable;

final class ApiExceptionRenderer
{
    public function render(Throwable $exception): ?JsonResponse
    {
        if ($exception instanceof HttpResponseException) {
            return null;
        }

        if ($exception instanceof ValidationException) {
            if ($exception->response !== null) {
                return null;
            }

            return ApiResponse::error(
                code: ApiErrorCode::VALIDATION_FAILED,
                message: __('The given data was invalid.'),
                status: $exception->status,
                errors: $exception->errors(),
            );
        }

        if ($exception instanceof AuthenticationException) {
            return ApiResponse::error(
                code: ApiErrorCode::UNAUTHENTICATED,
                message: __('Unauthenticated.'),
                status: Response::HTTP_UNAUTHORIZED,
            );
        }

        if ($exception instanceof HttpExceptionInterface) {
            $status = $exception->getStatusCode();

            if ($status < 400 || $status >= 600) {
                return null;
            }

            return $this->renderHttpException($exception);
        }

        return ApiResponse::error(
            code: ApiErrorCode::INTERNAL_SERVER_ERROR,
            message: __('An unexpected error occurred.'),
            status: Response::HTTP_INTERNAL_SERVER_ERROR,
        );
    }

    private function renderHttpException(
        HttpExceptionInterface $exception,
    ): JsonResponse {
        $status = $exception->getStatusCode();

        [$code, $message] = match ($status) {
            400 => [
                ApiErrorCode::BAD_REQUEST,
                __('The request is invalid.'),
            ],
            401 => [
                ApiErrorCode::UNAUTHENTICATED,
                __('Unauthenticated.'),
            ],
            403 => [
                ApiErrorCode::FORBIDDEN,
                __('You are not authorized to perform this action.'),
            ],
            404 => [
                ApiErrorCode::RESOURCE_NOT_FOUND,
                __('The requested resource was not found.'),
            ],
            405 => [
                ApiErrorCode::METHOD_NOT_ALLOWED,
                __('The HTTP method is not allowed.'),
            ],
            409 => [
                ApiErrorCode::RESOURCE_CONFLICT,
                __('The request conflicts with the current resource state.'),
            ],
            419 => [
                ApiErrorCode::CSRF_TOKEN_MISMATCH,
                __('Your session has expired. Please try again.'),
            ],
            422 => [
                ApiErrorCode::VALIDATION_FAILED,
                __('The given data was invalid.'),
            ],
            429 => [
                ApiErrorCode::TOO_MANY_REQUESTS,
                __('Too many requests. Please try again later.'),
            ],
            500 => [
                ApiErrorCode::INTERNAL_SERVER_ERROR,
                __('An unexpected error occurred.'),
            ],
            503 => [
                ApiErrorCode::SERVICE_UNAVAILABLE,
                __('The service is temporarily unavailable.'),
            ],
            default => [
                ApiErrorCode::HTTP_ERROR,
                __('The request could not be completed.'),
            ],
        };

        return ApiResponse::error(
            code: $code,
            message: $message,
            status: $status,
            headers: $this->sanitizeHeaders($exception->getHeaders()),
        );
    }

    /**
     * @param  array<string, string|string[]>  $headers
     * @return array<string, string|string[]>
     */
    private function sanitizeHeaders(array $headers): array
    {
        return array_filter(
            $headers,
            static fn (string $name): bool => ! in_array(
                strtolower($name),
                [
                    'content-type',
                    'content-length',
                    'content-encoding',
                    'transfer-encoding',
                ],
                true,
            ),
            ARRAY_FILTER_USE_KEY,
        );
    }
}
