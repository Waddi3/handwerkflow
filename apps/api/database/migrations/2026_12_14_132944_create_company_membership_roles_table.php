<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('company_membership_roles', function (Blueprint $table) {
            $table->id();

            $table->foreignId('company_membership_id')
                ->constrained('company_memberships')
                ->cascadeOnDelete();

            $table->string('role', 30);

            $table->timestamps();

            $table->unique(['company_membership_id', 'role']);
        });

        DB::statement("
            ALTER TABLE company_membership_roles
            ADD CONSTRAINT company_membership_roles_role_check
            CHECK (
                role IN (
                    'company_admin',
                    'dispatcher',
                    'technician'
                )
            )
        ");
    }

    public function down(): void
    {
        Schema::dropIfExists('company_membership_roles');
    }
};
