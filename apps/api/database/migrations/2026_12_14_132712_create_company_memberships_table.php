<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('company_memberships', function (Blueprint $table) {
            $table->id();
            $table->ulid('public_id')->unique();

            $table->foreignId('company_id')
                ->constrained('companies')
                ->restrictOnDelete();

            $table->foreignId('user_id')
                ->constrained('users')
                ->restrictOnDelete();

            $table->string('status', 20)->default('active');

            $table->timestamps();

            $table->unique(['company_id', 'user_id']);

            $table->index(['company_id', 'status']);
            $table->index(['user_id', 'status']);
        });

        DB::statement("
            ALTER TABLE company_memberships
            ADD CONSTRAINT company_memberships_status_check
            CHECK (status IN ('active', 'inactive'))
        ");
    }

    public function down(): void
    {
        Schema::dropIfExists('company_memberships');
    }
};
