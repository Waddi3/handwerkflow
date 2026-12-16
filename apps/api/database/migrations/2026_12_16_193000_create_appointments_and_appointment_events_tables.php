<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('appointments', function (Blueprint $table): void {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->foreignId('company_id')->constrained('companies')->restrictOnDelete();
            $table->foreignId('work_order_id');
            $table->foreignId('technician_profile_id');
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->string('status', 20)->default('scheduled');
            // Canonical UTC values, stored without session-timezone conversions.
            $table->dateTime('starts_at', 0);
            $table->dateTime('ends_at', 0);
            $table->dateTime('local_starts_at', 0);
            $table->dateTime('local_ends_at', 0);
            $table->string('timezone', 64);
            $table->boolean('shared_with_customer')->default(false);
            $table->text('notes')->nullable();
            $table->timestamp('cancelled_at')->nullable();
            $table->foreignId('cancelled_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->text('cancellation_reason')->nullable();
            $table->timestamps();

            $table->unique(['company_id', 'id']);
            $table->foreign(['company_id', 'work_order_id'], 'appointments_work_order_tenant_fk')
                ->references(['company_id', 'id'])->on('work_orders')->restrictOnDelete();
            $table->foreign(['company_id', 'technician_profile_id'], 'appointments_technician_tenant_fk')
                ->references(['company_id', 'id'])->on('technician_profiles')->restrictOnDelete();
            $table->index(['company_id', 'starts_at', 'ends_at'], 'appointments_calendar_index');
            $table->index(['technician_profile_id', 'status', 'starts_at', 'ends_at'], 'appointments_technician_time_index');
            $table->index(['company_id', 'work_order_id', 'status'], 'appointments_order_index');
        });

        DB::statement("
            ALTER TABLE appointments
            ADD CONSTRAINT appointments_range_check CHECK (starts_at < ends_at AND local_starts_at < local_ends_at),
            ADD CONSTRAINT appointments_status_check CHECK (
                (status = 'scheduled' AND cancelled_at IS NULL AND cancelled_by IS NULL AND cancellation_reason IS NULL)
                OR (status = 'cancelled' AND cancelled_at IS NOT NULL AND cancelled_by IS NOT NULL AND cancellation_reason IS NOT NULL)
            )
        ");

        Schema::create('appointment_events', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('company_id');
            $table->foreignId('appointment_id');
            $table->foreignId('actor_id')->constrained('users')->restrictOnDelete();
            $table->string('action', 20);
            $table->jsonb('previous')->nullable();
            $table->jsonb('current');
            $table->text('reason')->nullable();
            $table->timestamps();
            $table->foreign(['company_id', 'appointment_id'], 'appointment_events_tenant_fk')
                ->references(['company_id', 'id'])->on('appointments')->restrictOnDelete();
            $table->index(['appointment_id', 'id']);
        });

        DB::statement("
            ALTER TABLE appointment_events ADD CONSTRAINT appointment_events_action_check CHECK (
                (action = 'create' AND previous IS NULL)
                OR (action IN ('reschedule', 'cancel') AND previous IS NOT NULL AND reason IS NOT NULL)
            )
        ");
    }

    public function down(): void
    {
        Schema::dropIfExists('appointment_events');
        Schema::dropIfExists('appointments');
    }
};
