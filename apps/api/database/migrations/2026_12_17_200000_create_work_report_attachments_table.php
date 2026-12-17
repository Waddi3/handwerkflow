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
        Schema::create('work_report_attachments', function (Blueprint $table): void {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->foreignId('company_id');
            $table->foreignId('work_report_id');
            $table->foreignId('uploaded_membership_id');
            $table->foreignId('removed_membership_id')->nullable();
            $table->string('category', 20);
            $table->string('original_name', 180);
            $table->string('mime_type', 40);
            $table->unsignedBigInteger('size_bytes');
            $table->char('sha256', 64);
            $table->string('storage_key', 255)->unique();
            $table->unsignedInteger('added_version');
            $table->unsignedInteger('removed_version')->nullable();
            $table->timestamp('removed_at')->nullable();
            $table->timestamps();

            $table->foreign(['company_id', 'work_report_id'], 'report_attachments_report_tenant_fk')
                ->references(['company_id', 'id'])->on('work_reports')->restrictOnDelete();
            $table->foreign(['company_id', 'uploaded_membership_id'], 'report_attachments_uploader_tenant_fk')
                ->references(['company_id', 'id'])->on('company_memberships')->restrictOnDelete();
            $table->foreign(['company_id', 'removed_membership_id'], 'report_attachments_remover_tenant_fk')
                ->references(['company_id', 'id'])->on('company_memberships')->restrictOnDelete();
            $table->index(['company_id', 'work_report_id', 'removed_at'], 'report_attachments_report_idx');
        });

        DB::statement("
            ALTER TABLE work_report_attachments
            ADD CONSTRAINT report_attachments_category_check CHECK (category IN ('before', 'after', 'document', 'other')),
            ADD CONSTRAINT report_attachments_mime_check CHECK (
                mime_type IN ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')
                AND (category NOT IN ('before', 'after') OR mime_type LIKE 'image/%')
            ),
            ADD CONSTRAINT report_attachments_size_check CHECK (size_bytes BETWEEN 1 AND 10485760),
            ADD CONSTRAINT report_attachments_sha_check CHECK (sha256 ~ '^[0-9a-f]{64}$'),
            ADD CONSTRAINT report_attachments_versions_check CHECK (
                added_version >= 2 AND (
                    (removed_at IS NULL AND removed_membership_id IS NULL AND removed_version IS NULL)
                    OR (removed_at IS NOT NULL AND removed_membership_id IS NOT NULL
                        AND removed_version IS NOT NULL AND removed_version > added_version)
                )
            )
        ");
    }

    public function down(): void
    {
        Schema::dropIfExists('work_report_attachments');
    }
};
