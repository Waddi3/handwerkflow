<?php

declare(strict_types=1);

it('returns the versioned API information', function () {
    $response = $this->getJson('/api/v1');

    $response
        ->assertOk()
        ->assertExactJson([
            'success' => true,
            'message' => null,
            'data' => [
                'name' => 'HandwerkFlow API',
                'version' => 'v1',
                'status' => 'running',
            ],
        ]);
});

it('generates the correct versioned API route URLs', function () {
    expect(route('api.v1.index', absolute: false))
        ->toBe('/api/v1')
        ->and(route('api.v1.health', absolute: false))
        ->toBe('/api/v1/health');
});

it('returns not found for unsupported API versions', function () {
    $this->getJson('/api/v2')
        ->assertNotFound()
        ->assertJsonPath('success', false)
        ->assertJsonPath('code', 'RESOURCE_NOT_FOUND');
});
