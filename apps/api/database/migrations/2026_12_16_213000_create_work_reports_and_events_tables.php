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
        Schema::create('work_reports', function (Blueprint $table): void {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->foreignId('company_id')->constrained('companies')->restrictOnDelete();
            $table->foreignId('work_order_id');
            $table->foreignId('technician_membership_id');
            $table->string('status', 24)->default('draft');
            $table->string('outcome', 20);
            $table->unsignedInteger('version')->default(1);
            $table->text('summary');
            $table->text('notes')->nullable();
            $table->jsonb('time_entries');
            $table->jsonb('materials');
            $table->unsignedInteger('total_minutes')->default(0);
            $table->timestamp('submitted_at')->nullable();
            $table->timestamp('reviewed_at')->nullable();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->text('review_reason')->nullable();
            $table->timestamps();

            $table->unique(['company_id', 'id']);
            $table->foreign(['company_id', 'work_order_id'])->references(['company_id', 'id'])->on('work_orders')->restrictOnDelete();
            $table->foreign(['company_id', 'technician_membership_id'], 'work_reports_technician_tenant_fk')
                ->references(['company_id', 'id'])->on('company_memberships')->restrictOnDelete();
            $table->index(['company_id', 'status', 'id']);
            $table->index(['company_id', 'technician_membership_id', 'status'], 'work_reports_technician_status_idx');
            $table->index(['company_id', 'work_order_id', 'status'], 'work_reports_order_status_idx');
        });

        DB::statement("
            ALTER TABLE work_reports
            ADD CONSTRAINT work_reports_status_check CHECK (status IN ('draft', 'submitted', 'changes_requested', 'approved', 'voided')),
            ADD CONSTRAINT work_reports_outcome_check CHECK (outcome IN ('progress', 'completed')),
            ADD CONSTRAINT work_reports_version_check CHECK (version >= 1),
            ADD CONSTRAINT work_reports_minutes_check CHECK (total_minutes BETWEEN 0 AND 144000),
            ADD CONSTRAINT work_reports_time_entries_check CHECK (jsonb_typeof(time_entries) = 'array' AND jsonb_array_length(time_entries) <= 100),
            ADD CONSTRAINT work_reports_materials_check CHECK (jsonb_typeof(materials) = 'array' AND jsonb_array_length(materials) <= 100),
            ADD CONSTRAINT work_reports_submitted_check CHECK (status NOT IN ('submitted', 'changes_requested', 'approved') OR (submitted_at IS NOT NULL AND total_minutes > 0)),
            ADD CONSTRAINT work_reports_review_check CHECK (
                (status IN ('draft', 'submitted') AND reviewed_at IS NULL AND reviewed_by IS NULL AND review_reason IS NULL)
                OR (status IN ('changes_requested', 'approved', 'voided') AND reviewed_at IS NOT NULL AND reviewed_by IS NOT NULL
                    AND (status = 'approved' OR (review_reason IS NOT NULL AND length(trim(review_reason)) > 0)))
            )
        ");
        DB::statement("CREATE UNIQUE INDEX work_reports_one_open_per_order ON work_reports (company_id, work_order_id) WHERE status IN ('draft', 'submitted', 'changes_requested')");
        DB::statement("CREATE UNIQUE INDEX work_reports_one_final_approval ON work_reports (company_id, work_order_id) WHERE status = 'approved' AND outcome = 'completed'");

        Schema::create('work_report_events', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('company_id');
            $table->foreignId('work_report_id');
            $table->foreignId('actor_id')->constrained('users')->restrictOnDelete();
            $table->string('action', 30);
            $table->jsonb('previous')->nullable();
            $table->jsonb('current');
            $table->text('reason')->nullable();
            $table->timestamps();
            $table->foreign(['company_id', 'work_report_id'])->references(['company_id', 'id'])->on('work_reports')->restrictOnDelete();
            $table->index(['work_report_id', 'id']);
        });
        DB::statement("
            ALTER TABLE work_report_events
            ADD CONSTRAINT work_report_events_action_check CHECK (action IN ('create', 'update', 'submit', 'request_changes', 'approve', 'void')),
            ADD CONSTRAINT work_report_events_history_check CHECK (
                jsonb_typeof(\"current\") = 'object' AND
                ((action = 'create' AND previous IS NULL) OR (action <> 'create' AND previous IS NOT NULL AND jsonb_typeof(\"previous\") = 'object'))
            )
        ");
    }

    public function down(): void
    {
        Schema::dropIfExists('work_report_events');
        Schema::dropIfExists('work_reports');
    }
};
