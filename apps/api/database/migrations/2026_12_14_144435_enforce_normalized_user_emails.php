<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::statement('
            UPDATE users
            SET email = LOWER(BTRIM(email))
        ');

        DB::statement('
            ALTER TABLE users
            ADD CONSTRAINT users_email_normalized_check
            CHECK (email = LOWER(BTRIM(email)))
        ');
    }

    public function down(): void
    {
        DB::statement('
            ALTER TABLE users
            DROP CONSTRAINT users_email_normalized_check
        ');
    }
};
