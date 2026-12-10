<?php

test('the application returns the API information', function () {
    $response = $this->getJson('/');

    $response
        ->assertOk()
        ->assertExactJson([
            'name' => 'HandwerkFlow API',
            'status' => 'running',
        ]);
});

test('the application health check is successful', function () {
    $response = $this->get('/up');

    $response->assertOk();
});
