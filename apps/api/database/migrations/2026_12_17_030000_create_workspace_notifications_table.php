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
        Schema::create('workspace_notifications', function (Blueprint $table): void {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->foreignId('company_id');
            $table->foreignId('recipient_membership_id');
            $table->string('audience', 20);
            $table->string('type', 40);
            $table->string('target_kind', 30);
            $table->ulid('target_id');
            $table->unsignedBigInteger('source_event_id');
            $table->timestamp('created_at');
            $table->timestamp('read_at')->nullable();

            $table->foreign(['company_id', 'recipient_membership_id'], 'notifications_recipient_tenant_fk')
                ->references(['company_id', 'id'])->on('company_memberships')->restrictOnDelete();
            $table->unique(['company_id', 'recipient_membership_id', 'type', 'source_event_id'], 'notifications_event_recipient_unique');
            $table->index(['company_id', 'recipient_membership_id', 'id'], 'notifications_inbox_idx');
            $table->index(['company_id', 'recipient_membership_id', 'read_at'], 'notifications_unread_idx');
        });

        DB::statement("
            ALTER TABLE workspace_notifications
            ADD CONSTRAINT notifications_type_check CHECK (
                (audience = 'manager' AND target_kind = 'service_request' AND type = 'request_received')
                OR (audience = 'manager' AND target_kind = 'work_report' AND type = 'report_submitted')
                OR (audience = 'technician' AND target_kind = 'work_order' AND type IN ('order_assigned', 'order_cancelled'))
                OR (audience = 'technician' AND target_kind = 'appointment' AND type IN ('appointment_scheduled', 'appointment_rescheduled', 'appointment_cancelled'))
                OR (audience = 'technician' AND target_kind = 'work_report' AND type IN ('report_changes_requested', 'report_approved', 'report_voided'))
            )
        ");
    }

    public function down(): void
    {
        Schema::dropIfExists('workspace_notifications');
    }
};
