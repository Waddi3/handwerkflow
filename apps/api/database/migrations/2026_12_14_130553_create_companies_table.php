<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('companies', function (Blueprint $table) {
            $table->id();
            $table->ulid('public_id')->unique();

            $table->string('name');
            $table->string('slug', 100)->unique();

            $table->string('email');
            $table->string('phone', 50)->nullable();

            $table->string('street');
            $table->string('house_number', 20);
            $table->string('postal_code', 20);
            $table->string('city');
            $table->char('country_code', 2)->default('DE');

            $table->string('status', 20)->default('active');

            $table->timestamp('suspended_at')->nullable();

            $table->foreignId('suspended_by')
                ->nullable()
                ->constrained('users')
                ->restrictOnDelete();

            $table->text('suspension_reason')->nullable();

            $table->timestamps();

            $table->index('status');
        });

        DB::statement("
            ALTER TABLE companies
            ADD CONSTRAINT companies_status_check
            CHECK (status IN ('active', 'suspended'))
        ");
    }

    public function down(): void
    {
        Schema::dropIfExists('companies');
    }
};
