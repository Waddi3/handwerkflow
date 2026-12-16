<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('technician_profiles', function (Blueprint $table): void {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->foreignId('company_id')->constrained('companies')->restrictOnDelete();
            $table->foreignId('company_membership_id');
            $table->string('status', 20)->default('active');
            $table->string('specialization', 120)->nullable();
            $table->jsonb('skills')->default('[]');
            $table->string('work_phone', 50)->nullable();
            $table->string('timezone', 64)->default('Europe/Berlin');
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->timestamp('deactivated_at')->nullable();
            $table->foreignId('deactivated_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->text('deactivation_reason')->nullable();
            $table->timestamps();

            $table->foreign(['company_id', 'company_membership_id'], 'technician_profiles_membership_tenant_fk')
                ->references(['company_id', 'id'])->on('company_memberships')->restrictOnDelete();
            $table->unique(['company_id', 'company_membership_id'], 'technician_profiles_membership_unique');
            $table->unique(['company_id', 'id'], 'technician_profiles_tenant_id_unique');
            $table->index(['company_id', 'status']);
        });

        DB::statement("
            ALTER TABLE technician_profiles
            ADD CONSTRAINT technician_profiles_status_check CHECK (status IN ('active', 'inactive')),
            ADD CONSTRAINT technician_profiles_skills_check CHECK (
                jsonb_typeof(skills) = 'array' AND jsonb_array_length(skills) <= 20
            ),
            ADD CONSTRAINT technician_profiles_deactivation_check CHECK (
                (status = 'active' AND deactivated_at IS NULL AND deactivated_by IS NULL AND deactivation_reason IS NULL)
                OR (status = 'inactive' AND deactivated_at IS NOT NULL AND deactivated_by IS NOT NULL AND deactivation_reason IS NOT NULL)
            )
        ");

        Schema::create('technician_working_hours', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('company_id');
            $table->foreignId('technician_profile_id');
            $table->unsignedSmallInteger('weekday');
            $table->time('starts_at', 0);
            $table->time('ends_at', 0);
            $table->timestamps();

            $table->foreign(['company_id', 'technician_profile_id'], 'technician_hours_tenant_fk')
                ->references(['company_id', 'id'])->on('technician_profiles')->restrictOnDelete();
            $table->unique(['technician_profile_id', 'weekday', 'starts_at'], 'technician_hours_start_unique');
        });

        DB::statement('
            ALTER TABLE technician_working_hours
            ADD CONSTRAINT technician_hours_weekday_check CHECK (weekday BETWEEN 1 AND 7),
            ADD CONSTRAINT technician_hours_time_check CHECK (starts_at < ends_at)
        ');

        Schema::create('technician_unavailability_periods', function (Blueprint $table): void {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->foreignId('company_id');
            $table->foreignId('technician_profile_id');
            $table->string('kind', 20);
            $table->string('timezone', 64);
            // Wall-clock timestamps in the profile's timezone, not UTC instants.
            $table->dateTime('starts_at', 0);
            $table->dateTime('ends_at', 0);
            $table->text('reason')->nullable();
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->timestamp('cancelled_at')->nullable();
            $table->foreignId('cancelled_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->timestamps();

            $table->foreign(['company_id', 'technician_profile_id'], 'technician_periods_tenant_fk')
                ->references(['company_id', 'id'])->on('technician_profiles')->restrictOnDelete();
            $table->index(['technician_profile_id', 'starts_at', 'ends_at'], 'technician_periods_range_index');
        });

        DB::statement("
            ALTER TABLE technician_unavailability_periods
            ADD CONSTRAINT technician_periods_kind_check CHECK (kind IN ('leave', 'training', 'unavailable')),
            ADD CONSTRAINT technician_periods_range_check CHECK (starts_at < ends_at),
            ADD CONSTRAINT technician_periods_cancel_check CHECK (
                (cancelled_at IS NULL AND cancelled_by IS NULL)
                OR (cancelled_at IS NOT NULL AND cancelled_by IS NOT NULL)
            )
        ");
    }

    public function down(): void
    {
        Schema::dropIfExists('technician_unavailability_periods');
        Schema::dropIfExists('technician_working_hours');
        Schema::dropIfExists('technician_profiles');
    }
};
