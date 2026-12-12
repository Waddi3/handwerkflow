<?php

declare(strict_types=1);

use App\Shared\Http\Enums\ApiErrorCode;
use App\Shared\Http\Responses\ApiResponse;
use Symfony\Component\HttpFoundation\Response;

it('creates a standardized success response', function () {
    $response = ApiResponse::success(
        data: ['id' => 1],
        message: 'Resource retrieved successfully.',
    );

    expect($response->getStatusCode())
        ->toBe(Response::HTTP_OK)
        ->and($response->getData(true))
        ->toBe([
            'success' => true,
            'message' => 'Resource retrieved successfully.',
            'data' => ['id' => 1],
        ]);
});

it('supports a custom success status code', function () {
    $response = ApiResponse::success(
        data: ['id' => 1],
        message: 'Resource created successfully.',
        status: Response::HTTP_CREATED,
    );

    expect($response->getStatusCode())
        ->toBe(Response::HTTP_CREATED)
        ->and($response->getData(true))
        ->toBe([
            'success' => true,
            'message' => 'Resource created successfully.',
            'data' => ['id' => 1],
        ]);
});

it('supports empty response data and message', function () {
    $response = ApiResponse::success();

    expect($response->getStatusCode())
        ->toBe(Response::HTTP_OK)
        ->and($response->getData(true))
        ->toBe([
            'success' => true,
            'message' => null,
            'data' => null,
        ]);
});

it('creates a standardized error response', function () {
    $response = ApiResponse::error(
        code: ApiErrorCode::RESOURCE_NOT_FOUND,
        message: 'Resource not found.',
        status: Response::HTTP_NOT_FOUND,
    );

    expect($response->getStatusCode())
        ->toBe(Response::HTTP_NOT_FOUND)
        ->and($response->getData(true))
        ->toBe([
            'success' => false,
            'message' => 'Resource not found.',
            'code' => 'RESOURCE_NOT_FOUND',
            'errors' => null,
        ]);
});

it('supports validation errors', function () {
    $response = ApiResponse::error(
        code: ApiErrorCode::VALIDATION_FAILED,
        message: 'The given data was invalid.',
        status: Response::HTTP_UNPROCESSABLE_ENTITY,
        errors: [
            'email' => [
                'The email field is required.',
            ],
        ],
    );

    expect($response->getStatusCode())
        ->toBe(422)
        ->and($response->getData(true))
        ->toBe([
            'success' => false,
            'message' => 'The given data was invalid.',
            'code' => 'VALIDATION_FAILED',
            'errors' => [
                'email' => [
                    'The email field is required.',
                ],
            ],
        ]);
});

it('supports custom error response headers', function () {
    $response = ApiResponse::error(
        code: ApiErrorCode::TOO_MANY_REQUESTS,
        message: 'Too many requests.',
        status: Response::HTTP_TOO_MANY_REQUESTS,
        headers: [
            'Retry-After' => '60',
        ],
    );

    expect($response->getStatusCode())
        ->toBe(Response::HTTP_TOO_MANY_REQUESTS)
        ->and($response->headers->get('Retry-After'))
        ->toBe('60');
});

it('creates an empty no content response', function () {
    $response = ApiResponse::noContent();

    expect($response->getStatusCode())
        ->toBe(Response::HTTP_NO_CONTENT)
        ->and($response->getContent())
        ->toBe('');
});

it('rejects invalid success status codes', function (int $status) {
    expect(fn () => ApiResponse::success(status: $status))
        ->toThrow(InvalidArgumentException::class);
})->with([
    199,
    204,
    205,
    301,
    400,
    500,
]);

it('rejects invalid error status codes', function (int $status) {
    expect(fn () => ApiResponse::error(
        code: ApiErrorCode::BAD_REQUEST,
        message: 'Invalid request.',
        status: $status,
    ))->toThrow(InvalidArgumentException::class);
})->with([
    200,
    201,
    302,
    399,
    600,
]);
