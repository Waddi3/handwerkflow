<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (DB::table('users')->exists()) {
            throw new RuntimeException(
                'Existing users require a dedicated data migration.'
            );
        }

        Schema::table('users', function (Blueprint $table) {
            $table->ulid('public_id')->unique();
            $table->string('first_name', 100);
            $table->string('last_name', 100);
            $table->string('password')->nullable()->change();
            $table->boolean('is_super_admin')->default(false);
            $table->dropColumn('name');
        });
    }

    public function down(): void
    {
        if (DB::table('users')->exists()) {
            throw new RuntimeException(
                'Cannot safely roll back the user schema while users exist.'
            );
        }

        Schema::table('users', function (Blueprint $table) {
            $table->string('name');
            $table->string('password')->nullable(false)->change();

            $table->dropUnique(['public_id']);

            $table->dropColumn([
                'public_id',
                'first_name',
                'last_name',
                'is_super_admin',
            ]);
        });
    }
};
