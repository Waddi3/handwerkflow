<?php

declare(strict_types=1);

use Illuminate\Auth\AuthenticationException;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\Response;

it('returns a standardized response for unknown API routes', function () {
    $this->getJson('/api/v1/non-existing-resource')
        ->assertNotFound()
        ->assertExactJson([
            'success' => false,
            'message' => 'The requested resource was not found.',
            'code' => 'RESOURCE_NOT_FOUND',
            'errors' => null,
        ]);
});

it('returns JSON errors without an accept header', function () {
    $this->get('/api/v1/non-existing-resource')
        ->assertNotFound()
        ->assertHeader('Content-Type', 'application/json')
        ->assertJsonPath('code', 'RESOURCE_NOT_FOUND');
});

it('returns a standardized method not allowed response', function () {
    $this->postJson('/api/v1')
        ->assertStatus(Response::HTTP_METHOD_NOT_ALLOWED)
        ->assertHeader('Allow')
        ->assertJsonPath('success', false)
        ->assertJsonPath('code', 'METHOD_NOT_ALLOWED');
});

it('returns standardized validation errors', function () {
    Route::post('/api/v1/_test/validation', function (Request $request) {
        return $request->validate([
            'email' => ['required', 'email'],
        ]);
    });

    $this->postJson('/api/v1/_test/validation', [])
        ->assertUnprocessable()
        ->assertJsonPath('success', false)
        ->assertJsonPath('code', 'VALIDATION_FAILED')
        ->assertJsonStructure([
            'success',
            'message',
            'code',
            'errors' => [
                'email',
            ],
        ]);
});

it('returns a standardized unauthenticated response', function () {
    Route::get('/api/v1/_test/authentication', function () {
        throw new AuthenticationException;
    });

    $this->getJson('/api/v1/_test/authentication')
        ->assertUnauthorized()
        ->assertJsonPath('success', false)
        ->assertJsonPath('code', 'UNAUTHENTICATED');
});

it('returns a standardized forbidden response', function () {
    Route::get('/api/v1/_test/authorization', function () {
        abort(403);
    });

    $this->getJson('/api/v1/_test/authorization')
        ->assertForbidden()
        ->assertJsonPath('success', false)
        ->assertJsonPath('code', 'FORBIDDEN');
});

it('preserves rate limit response headers', function () {
    Route::get('/api/v1/_test/rate-limit', function () {
        abort(429, 'Too many requests.', [
            'Retry-After' => '60',
        ]);
    });

    $this->getJson('/api/v1/_test/rate-limit')
        ->assertStatus(Response::HTTP_TOO_MANY_REQUESTS)
        ->assertHeader('Retry-After', '60')
        ->assertJsonPath('code', 'TOO_MANY_REQUESTS');
});

it('does not expose sensitive exception details', function () {
    config(['app.debug' => true]);

    Route::get('/api/v1/_test/server-error', function () {
        throw new RuntimeException(
            'Sensitive internal database information.'
        );
    });

    $this->getJson('/api/v1/_test/server-error')
        ->assertInternalServerError()
        ->assertExactJson([
            'success' => false,
            'message' => 'An unexpected error occurred.',
            'code' => 'INTERNAL_SERVER_ERROR',
            'errors' => null,
        ])
        ->assertDontSee('Sensitive internal database information.');
});

it('preserves default error handling outside API routes', function () {
    $this->get('/non-existing-web-page')
        ->assertNotFound()
        ->assertHeader('Content-Type', 'text/html; charset=utf-8');
});

it('maps HTTP exceptions to standardized error codes', function (
    int $status,
    string $code,
) {
    Route::get('/api/v1/_test/http-error', function () use ($status) {
        abort($status);
    });

    $this->getJson('/api/v1/_test/http-error')
        ->assertStatus($status)
        ->assertJsonPath('success', false)
        ->assertJsonPath('code', $code)
        ->assertJsonPath('errors', null);
})->with([
    'bad request' => [400, 'BAD_REQUEST'],
    'unauthenticated' => [401, 'UNAUTHENTICATED'],
    'forbidden' => [403, 'FORBIDDEN'],
    'not found' => [404, 'RESOURCE_NOT_FOUND'],
    'conflict' => [409, 'RESOURCE_CONFLICT'],
    'csrf token mismatch' => [419, 'CSRF_TOKEN_MISMATCH'],
    'validation failed' => [422, 'VALIDATION_FAILED'],
    'too many requests' => [429, 'TOO_MANY_REQUESTS'],
    'internal server error' => [500, 'INTERNAL_SERVER_ERROR'],
    'service unavailable' => [503, 'SERVICE_UNAVAILABLE'],
    'unmapped HTTP error' => [418, 'HTTP_ERROR'],
]);

it('preserves the authentication challenge header', function () {
    Route::get('/api/v1/_test/authentication-challenge', function () {
        abort(401, '', [
            'WWW-Authenticate' => 'Bearer',
        ]);
    });

    $this->getJson('/api/v1/_test/authentication-challenge')
        ->assertUnauthorized()
        ->assertHeader('WWW-Authenticate', 'Bearer')
        ->assertJsonPath('code', 'UNAUTHENTICATED');
});

it('preserves explicit HTTP exception responses', function () {
    Route::get('/api/v1/_test/explicit-response', function () {
        throw new HttpResponseException(
            response()->json(
                ['message' => 'Custom response.'],
                Response::HTTP_CONFLICT,
                ['X-Custom-Header' => 'preserved'],
            )
        );
    });

    $this->getJson('/api/v1/_test/explicit-response')
        ->assertConflict()
        ->assertHeader('X-Custom-Header', 'preserved')
        ->assertExactJson([
            'message' => 'Custom response.',
        ]);
});

it('preserves explicit redirect responses', function () {
    Route::get('/api/v1/_test/redirect-response', function () {
        throw new HttpResponseException(
            redirect('/api/v1')
        );
    });

    $this->getJson('/api/v1/_test/redirect-response')
        ->assertRedirect('/api/v1');
});

it('delegates non-error HTTP exceptions to Laravel', function () {
    Route::get('/api/v1/_test/http-redirect', function () {
        abort(Response::HTTP_FOUND, '', [
            'Location' => '/api/v1',
        ]);
    });

    $this->getJson('/api/v1/_test/http-redirect')
        ->assertStatus(Response::HTTP_FOUND)
        ->assertHeader('Location', '/api/v1');
});

it('removes incompatible content headers from API errors', function () {
    Route::get('/api/v1/_test/content-headers', function () {
        abort(Response::HTTP_TOO_MANY_REQUESTS, '', [
            'Content-Type' => 'text/html',
            'content-length' => '99999',
            'Content-Encoding' => 'gzip',
            'Transfer-Encoding' => 'chunked',
            'Retry-After' => '60',
        ]);
    });

    $this->getJson('/api/v1/_test/content-headers')
        ->assertStatus(Response::HTTP_TOO_MANY_REQUESTS)
        ->assertHeader('Content-Type', 'application/json')
        ->assertHeaderMissing('Content-Length')
        ->assertHeaderMissing('Content-Encoding')
        ->assertHeaderMissing('Transfer-Encoding')
        ->assertHeader('Retry-After', '60')
        ->assertJsonPath('code', 'TOO_MANY_REQUESTS');
});

it('preserves explicit validation exception responses', function () {
    Route::get('/api/v1/_test/custom-validation', function () {
        $validator = Validator::make([], [
            'email' => ['required'],
        ]);

        throw new ValidationException(
            $validator,
            response()->json([
                'message' => 'Custom validation response.',
            ], Response::HTTP_UNPROCESSABLE_ENTITY),
        );
    });

    $this->getJson('/api/v1/_test/custom-validation')
        ->assertUnprocessable()
        ->assertExactJson([
            'message' => 'Custom validation response.',
        ]);
});
