<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->string('preferred_locale', 2)->nullable();
            $table->string('preferred_theme', 10)->nullable();
        });

        // Null means the user has not selected an account-wide preference yet.
        DB::statement("ALTER TABLE users ADD CONSTRAINT users_preferred_locale_check CHECK (preferred_locale IN ('de', 'en'))");
        DB::statement("ALTER TABLE users ADD CONSTRAINT users_preferred_theme_check CHECK (preferred_theme IN ('light', 'dark', 'system'))");
    }

    public function down(): void
    {
        DB::statement('ALTER TABLE users DROP CONSTRAINT users_preferred_locale_check');
        DB::statement('ALTER TABLE users DROP CONSTRAINT users_preferred_theme_check');

        Schema::table('users', function (Blueprint $table): void {
            $table->dropColumn(['preferred_locale', 'preferred_theme']);
        });
    }
};
