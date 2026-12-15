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
        Schema::create('company_invitations', function (Blueprint $table): void {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->foreignId('company_id')->constrained('companies')->restrictOnDelete();
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->string('email');
            $table->jsonb('roles');
            $table->boolean('is_initial_admin')->default(false);
            $table->char('token_hash', 64)->unique();
            $table->timestamp('expires_at');
            $table->timestamp('last_issued_at');
            $table->string('notification_status', 20)->default('pending');
            $table->timestamp('accepted_at')->nullable();
            $table->foreignId('accepted_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->timestamp('revoked_at')->nullable();
            $table->timestamps();

            $table->index(['company_id', 'is_initial_admin']);
        });

        DB::statement("
            ALTER TABLE company_invitations
            ADD CONSTRAINT company_invitations_email_check
                CHECK (email = lower(btrim(email))),
            ADD CONSTRAINT company_invitations_roles_check
                CHECK (
                    jsonb_typeof(roles) = 'array'
                    AND jsonb_array_length(roles) BETWEEN 1 AND 3
                    AND roles <@ '[\"company_admin\", \"dispatcher\", \"technician\"]'::jsonb
                ),
            ADD CONSTRAINT company_invitations_notification_check
                CHECK (notification_status IN ('pending', 'requested', 'failed')),
            ADD CONSTRAINT company_invitations_state_check
                CHECK (
                    (accepted_at IS NULL OR revoked_at IS NULL)
                    AND ((accepted_at IS NULL) = (accepted_by IS NULL))
                ),
            ADD CONSTRAINT company_invitations_initial_admin_check
                CHECK (NOT is_initial_admin OR roles = '[\"company_admin\"]'::jsonb)
        ");

        DB::statement('
            CREATE UNIQUE INDEX company_invitations_pending_email_unique
            ON company_invitations (company_id, email)
            WHERE accepted_at IS NULL AND revoked_at IS NULL
        ');

        DB::statement('
            CREATE UNIQUE INDEX company_invitations_pending_initial_admin_unique
            ON company_invitations (company_id)
            WHERE is_initial_admin AND accepted_at IS NULL AND revoked_at IS NULL
        ');
    }

    public function down(): void
    {
        Schema::dropIfExists('company_invitations');
    }
};
