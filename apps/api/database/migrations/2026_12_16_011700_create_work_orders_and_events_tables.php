<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('company_memberships', function (Blueprint $table): void {
            $table->unique(['company_id', 'id'], 'company_memberships_tenant_id_unique');
        });

        Schema::create('work_orders', function (Blueprint $table): void {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->foreignId('company_id')->constrained('companies')->restrictOnDelete();
            $table->foreignId('service_request_id');
            $table->foreignId('assigned_membership_id')->nullable();
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->string('status', 20)->default('unassigned');
            $table->string('held_from_status', 20)->nullable();
            $table->string('title', 200);
            $table->text('description');
            $table->string('contact_name');
            $table->string('email')->nullable();
            $table->string('phone', 50)->nullable();
            $table->string('street');
            $table->string('house_number', 20)->nullable();
            $table->string('postal_code', 20);
            $table->string('city');
            $table->char('country_code', 2);
            $table->timestamps();

            $table->unique(['company_id', 'id']);
            $table->foreign(['company_id', 'service_request_id'])->references(['company_id', 'id'])->on('service_requests')->restrictOnDelete();
            $table->foreign(['company_id', 'assigned_membership_id'])->references(['company_id', 'id'])->on('company_memberships')->restrictOnDelete();
            $table->index(['company_id', 'status']);
            $table->index(['company_id', 'service_request_id', 'status'], 'work_orders_request_status_index');
            $table->index(['company_id', 'assigned_membership_id', 'status'], 'work_orders_assignee_status_index');
        });

        DB::statement("
            ALTER TABLE work_orders
            ADD CONSTRAINT work_orders_status_check CHECK (
                status IN ('unassigned', 'assigned', 'in_progress', 'on_hold', 'completed', 'cancelled')
            ),
            ADD CONSTRAINT work_orders_assignment_check CHECK (
                (status = 'unassigned' AND assigned_membership_id IS NULL)
                OR (status IN ('assigned', 'in_progress', 'on_hold', 'completed') AND assigned_membership_id IS NOT NULL)
                OR status = 'cancelled'
            ),
            ADD CONSTRAINT work_orders_hold_check CHECK (
                (status = 'on_hold' AND held_from_status IS NOT NULL AND held_from_status IN ('assigned', 'in_progress'))
                OR (status <> 'on_hold' AND held_from_status IS NULL)
            ),
            ADD CONSTRAINT work_orders_country_check CHECK (country_code ~ '^[A-Z]{2}$')
        ");

        Schema::create('work_order_events', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('company_id');
            $table->foreignId('work_order_id');
            $table->foreignId('actor_id')->constrained('users')->restrictOnDelete();
            $table->foreignId('previous_membership_id')->nullable();
            $table->foreignId('assigned_membership_id')->nullable();
            $table->string('action', 30);
            $table->string('from_status', 20)->nullable();
            $table->string('to_status', 20);
            $table->text('reason')->nullable();
            $table->date('expected_resume_date')->nullable();
            $table->timestamps();

            $table->foreign(['company_id', 'work_order_id'])->references(['company_id', 'id'])->on('work_orders')->restrictOnDelete();
            $table->foreign(['company_id', 'previous_membership_id'])->references(['company_id', 'id'])->on('company_memberships')->restrictOnDelete();
            $table->foreign(['company_id', 'assigned_membership_id'])->references(['company_id', 'id'])->on('company_memberships')->restrictOnDelete();
            $table->index(['work_order_id', 'id']);
        });

        DB::statement("
            ALTER TABLE work_order_events
            ADD CONSTRAINT work_order_events_from_check CHECK (
                from_status IS NULL OR from_status IN ('unassigned', 'assigned', 'in_progress', 'on_hold', 'completed', 'cancelled')
            ),
            ADD CONSTRAINT work_order_events_to_check CHECK (
                to_status IN ('unassigned', 'assigned', 'in_progress', 'on_hold', 'completed', 'cancelled')
            ),
            ADD CONSTRAINT work_order_events_initial_check CHECK (
                (action = 'create' AND from_status IS NULL AND to_status = 'unassigned')
                OR (action <> 'create' AND from_status IS NOT NULL)
            )
        ");
    }

    public function down(): void
    {
        Schema::dropIfExists('work_order_events');
        Schema::dropIfExists('work_orders');
        Schema::table('company_memberships', function (Blueprint $table): void {
            $table->dropUnique('company_memberships_tenant_id_unique');
        });
    }
};
