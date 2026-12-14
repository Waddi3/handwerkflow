<?php

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Laravel\Sanctum\Http\Middleware\EnsureFrontendRequestsAreStateful;

uses(RefreshDatabase::class);

beforeEach(function () {
    config([
        'sanctum.stateful' => ['127.0.0.1:5173'],
    ]);

    Route::middleware(['api'])
        ->get('/api/v1/testing/session', function (Request $request) {
            return response()->json([
                'has_session' => $request->hasSession(),
            ]);
        });

    Route::middleware(['api', 'auth:sanctum'])
        ->get('/api/v1/testing/authenticated', function () {
            return response()->noContent();
        });
});

it('recognizes requests from the trusted frontend', function () {
    $request = Request::create(
        '/api/v1/testing/session',
        'GET',
        server: [
            'HTTP_ORIGIN' => 'http://127.0.0.1:5173',
        ],
    );

    expect(
        EnsureFrontendRequestsAreStateful::fromFrontend($request)
    )->toBeTrue();
});

it('does not recognize untrusted origins as stateful', function () {
    $request = Request::create(
        '/api/v1/testing/session',
        'GET',
        server: [
            'HTTP_ORIGIN' => 'https://untrusted.example',
        ],
    );

    expect(
        EnsureFrontendRequestsAreStateful::fromFrontend($request)
    )->toBeFalse();
});

it('starts sessions for trusted frontend requests', function () {
    $this->getJson('/api/v1/testing/session', [
        'Origin' => 'http://127.0.0.1:5173',
    ])
        ->assertOk()
        ->assertJsonPath('has_session', true);
});

it('does not start sessions for untrusted frontend requests', function () {
    $this->getJson('/api/v1/testing/session', [
        'Origin' => 'https://untrusted.example',
    ])
        ->assertOk()
        ->assertJsonPath('has_session', false);
});

it('does not start sessions for requests without frontend headers', function () {
    $this->getJson('/api/v1/testing/session')
        ->assertOk()
        ->assertJsonPath('has_session', false);
});

it('rejects unauthenticated requests to protected routes', function () {
    $this->getJson('/api/v1/testing/authenticated', [
        'Origin' => 'http://127.0.0.1:5173',
    ])->assertUnauthorized();
});

it('allows authenticated users to access protected routes', function () {
    $user = User::factory()->create();

    $this->actingAs($user, 'web')
        ->getJson('/api/v1/testing/authenticated', [
            'Origin' => 'http://127.0.0.1:5173',
        ])
        ->assertNoContent();
});

it('initializes csrf cookies successfully', function () {
    $this->get('/sanctum/csrf-cookie')
        ->assertNoContent()
        ->assertCookie('XSRF-TOKEN')
        ->assertCookie(config('session.cookie'));
});

it('does not grant cross-origin access to untrusted websites', function () {
    $this->getJson('/api/v1/testing/session', [
        'Origin' => 'https://untrusted.example',
    ])
        ->assertOk()
        ->assertHeaderMissing('Access-Control-Allow-Origin');
});
