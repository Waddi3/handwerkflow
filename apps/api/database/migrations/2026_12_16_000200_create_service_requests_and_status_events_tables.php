<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('customer_addresses', function (Blueprint $table): void {
            $table->unique(['company_id', 'customer_id', 'id'], 'customer_addresses_tenant_customer_id_unique');
        });

        Schema::create('service_requests', function (Blueprint $table): void {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->foreignId('company_id')->constrained('companies')->restrictOnDelete();
            $table->foreignId('customer_id')->nullable();
            $table->foreignId('customer_address_id')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->string('source', 20);
            $table->string('status', 20)->default('new');
            $table->string('held_from_status', 20)->nullable();
            $table->string('subject', 200);
            $table->text('description');
            // Preserve the submitted contact and service location independently of later master-data edits.
            $table->string('contact_name');
            $table->string('email')->nullable();
            $table->string('phone', 50)->nullable();
            $table->string('street');
            $table->string('house_number', 20)->nullable();
            $table->string('postal_code', 20);
            $table->string('city');
            $table->char('country_code', 2)->default('DE');
            $table->char('tracking_token_hash', 64)->nullable()->unique();
            $table->char('submission_key_hash', 64)->nullable();
            $table->unique(['company_id', 'submission_key_hash'], 'service_requests_submission_key_unique');
            $table->char('submission_fingerprint', 64)->nullable();
            $table->timestamps();

            $table->foreign(['company_id', 'customer_id'], 'service_requests_customer_tenant_fk')
                ->references(['company_id', 'id'])->on('customers')->restrictOnDelete();
            $table->foreign(['company_id', 'customer_id', 'customer_address_id'], 'service_requests_address_customer_tenant_fk')
                ->references(['company_id', 'customer_id', 'id'])->on('customer_addresses')->restrictOnDelete();
            $table->unique(['company_id', 'id']);
            $table->index(['company_id', 'status', 'id']);
            $table->index(['company_id', 'customer_id']);
        });

        DB::statement("
            ALTER TABLE service_requests
            ADD CONSTRAINT service_requests_status_check CHECK (
                status IN ('new', 'under_review', 'accepted', 'in_progress', 'on_hold', 'resolved', 'closed', 'rejected', 'cancelled')
            ),
            ADD CONSTRAINT service_requests_link_check CHECK (
                (customer_id IS NULL AND customer_address_id IS NULL)
                OR (customer_id IS NOT NULL AND customer_address_id IS NOT NULL)
            ),
            ADD CONSTRAINT service_requests_accepted_link_check CHECK (
                status NOT IN ('accepted', 'in_progress', 'resolved', 'closed')
                OR customer_id IS NOT NULL
            ),
            ADD CONSTRAINT service_requests_source_check CHECK (
                (source = 'public' AND created_by IS NULL
                    AND tracking_token_hash IS NOT NULL AND submission_key_hash IS NOT NULL
                    AND submission_fingerprint IS NOT NULL AND email IS NOT NULL)
                OR
                (source = 'internal' AND created_by IS NOT NULL
                    AND tracking_token_hash IS NULL AND submission_key_hash IS NULL
                    AND submission_fingerprint IS NULL AND customer_id IS NOT NULL)
            ),
            ADD CONSTRAINT service_requests_hold_check CHECK (
                (status = 'on_hold' AND held_from_status IS NOT NULL
                    AND held_from_status IN ('under_review', 'accepted', 'in_progress'))
                OR (status <> 'on_hold' AND held_from_status IS NULL)
            ),
            ADD CONSTRAINT service_requests_country_check CHECK (country_code ~ '^[A-Z]{2}$')
        ");

        Schema::create('service_request_status_events', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('service_request_id')->constrained('service_requests')->restrictOnDelete();
            $table->foreignId('actor_id')->nullable()->constrained('users')->restrictOnDelete();
            $table->string('action', 30);
            $table->string('from_status', 20)->nullable();
            $table->string('to_status', 20);
            $table->text('reason')->nullable();
            $table->date('expected_resume_date')->nullable();
            $table->timestamps();
            $table->index(['service_request_id', 'id']);
        });

        DB::statement("
            ALTER TABLE service_request_status_events
            ADD CONSTRAINT service_request_events_to_status_check CHECK (
                to_status IN ('new', 'under_review', 'accepted', 'in_progress', 'on_hold', 'resolved', 'closed', 'rejected', 'cancelled')
            ),
            ADD CONSTRAINT service_request_events_from_status_check CHECK (
                from_status IS NULL OR from_status IN ('new', 'under_review', 'accepted', 'in_progress', 'on_hold', 'resolved', 'closed', 'rejected', 'cancelled')
            ),
            ADD CONSTRAINT service_request_events_initial_check CHECK (
                (action = 'create' AND from_status IS NULL AND to_status = 'new')
                OR (action <> 'create' AND from_status IS NOT NULL AND actor_id IS NOT NULL AND from_status <> to_status)
            )
        ");
    }

    public function down(): void
    {
        Schema::dropIfExists('service_request_status_events');
        Schema::dropIfExists('service_requests');
        Schema::table('customer_addresses', function (Blueprint $table): void {
            $table->dropUnique('customer_addresses_tenant_customer_id_unique');
        });
    }
};
