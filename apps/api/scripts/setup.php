<?php

declare(strict_types=1);

$root = dirname(__DIR__);
$envPath = $root.'/.env';
$examplePath = $root.'/.env.example';

if (! is_file($envPath)) {
    if (! copy($examplePath, $envPath)) {
        fwrite(STDERR, "Failed to create .env file.\n");

        exit(1);
    }

    echo "Environment file created.\n";
}

require $root.'/vendor/autoload.php';

$environment = Dotenv\Dotenv::parse(file_get_contents($envPath));

if (trim($environment['APP_KEY'] ?? '') !== '') {
    echo "Existing application key preserved.\n";

    exit(0);
}

chdir($root);

passthru(
    escapeshellarg(PHP_BINARY).' artisan key:generate --no-interaction',
    $exitCode
);

exit($exitCode);
