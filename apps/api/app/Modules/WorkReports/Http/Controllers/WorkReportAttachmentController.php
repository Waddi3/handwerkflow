<?php

declare(strict_types=1);

namespace App\Modules\WorkReports\Http\Controllers;

use App\Modules\Companies\Models\Company;
use App\Modules\Companies\Models\CompanyMembership;
use App\Modules\Companies\Support\CompanyAccess;
use App\Modules\WorkOrders\Support\WorkOrderAccess;
use App\Modules\WorkReports\Models\WorkReport;
use App\Modules\WorkReports\Models\WorkReportAttachment;
use App\Modules\WorkReports\Support\AttachmentInput;
use App\Modules\WorkReports\Support\WorkReportAccess;
use App\Modules\WorkReports\Support\WorkReportHistory;
use App\Modules\WorkReports\Support\WorkReportInput;
use App\Shared\Http\Responses\ApiResponse;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

class WorkReportAttachmentController
{
    private const DISK = 'work_report_attachments';

    public function index(Request $request, Company $company, string $report): JsonResponse
    {
        $actor = WorkOrderAccess::membership($request, $company);
        $record = WorkReportAccess::record($company, $actor, $report);

        return ApiResponse::success(data: $this->listing($record, $actor));
    }

    public function store(Request $request, Company $company, string $report): JsonResponse
    {
        // Check the caller and parent before reading potentially expensive file bytes.
        $actor = WorkOrderAccess::membership($request, $company);
        $record = WorkReportAccess::record($company, $actor, $report);
        $this->ensureEditable($record, $actor, $request);

        $input = AttachmentInput::upload($request);
        $id = strtolower((string) Str::ulid());
        $directory = 'companies/'.$company->public_id.'/reports/'.$record->public_id;
        $filename = $id.'.'.$input['extension'];
        $key = $directory.'/'.$filename;

        try {
            $data = DB::transaction(function () use ($request, $company, $report, $input, $id, $directory, $filename, $key): array {
                $locked = WorkOrderAccess::lockCompany($company);
                $actor = WorkOrderAccess::membership($request, $locked);
                $record = WorkReportAccess::record($locked, $actor, $report, true);
                $this->ensureEditable($record, $actor, $request);
                $this->ensureCapacity($record, $input['size']);

                $previous = WorkReportHistory::snapshot($record);
                $storage = $this->storage();
                abort_unless($storage->putFileAs($directory, $input['file'], $filename) === $key, 503, 'Attachment storage is unavailable.');

                $attachment = new WorkReportAttachment;
                $attachment->forceFill([
                    'public_id' => $id,
                    'company_id' => $record->company_id,
                    'work_report_id' => $record->getKey(),
                    'uploaded_membership_id' => $actor->getKey(),
                    'category' => $input['category'],
                    'original_name' => $input['name'],
                    'mime_type' => $input['mime'],
                    'size_bytes' => $input['size'],
                    'sha256' => $input['sha256'],
                    'storage_key' => $key,
                    'added_version' => $record->version + 1,
                ])->save();

                $record->forceFill(['version' => $record->version + 1])->save();
                WorkReportHistory::record($record->refresh(), CompanyAccess::verifiedUser($request), 'update', $previous, 'Attachment added: '.$attachment->original_name);

                return $this->listing($record, $actor);
            });
        } catch (Throwable $exception) {
            // Storage is not part of the SQL transaction. Best-effort
            // cleanup for an uncommitted upload; preserve the original error.
            try {
                // In doubt, retain the object instead of deleting evidence
                // for a transaction that may have committed.
                if (! WorkReportAttachment::query()->where('storage_key', $key)->exists()) {
                    $this->storage()->delete($key);
                }
            } catch (Throwable $cleanupFailure) {
                report($cleanupFailure);
            }

            throw $exception;
        }

        return ApiResponse::success(data: $data, status: 201);
    }

    public function remove(Request $request, Company $company, string $report, string $attachment): JsonResponse
    {
        $data = DB::transaction(function () use ($request, $company, $report, $attachment): array {
            $locked = WorkOrderAccess::lockCompany($company);
            $actor = WorkOrderAccess::membership($request, $locked);
            $record = WorkReportAccess::record($locked, $actor, $report, true);
            $this->ensureEditable($record, $actor, $request);
            $file = $this->active($record)->where('public_id', $attachment)->firstOrFail();

            $previous = WorkReportHistory::snapshot($record);
            $file->forceFill([
                'removed_membership_id' => $actor->getKey(),
                'removed_version' => $record->version + 1,
                'removed_at' => now(),
            ])->save();
            $record->forceFill(['version' => $record->version + 1])->save();
            WorkReportHistory::record($record->refresh(), CompanyAccess::verifiedUser($request), 'update', $previous, 'Attachment removed: '.$file->original_name);

            // Retain the former evidence privately with its version metadata.
            // Removed files are no longer listed or downloadable through this API.
            return $this->listing($record, $actor);
        });

        return ApiResponse::success(data: $data);
    }

    public function download(Request $request, Company $company, string $report, string $attachment): StreamedResponse
    {
        $actor = WorkOrderAccess::membership($request, $company);
        $record = WorkReportAccess::record($company, $actor, $report);
        $file = $this->active($record)->where('public_id', $attachment)->firstOrFail();
        $storage = $this->storage();
        abort_unless($storage->exists($file->storage_key), 404);

        return $storage->download($file->storage_key, $file->original_name, [
            'Content-Type' => $file->mime_type,
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'private, no-store',
            'Content-Security-Policy' => "default-src 'none'; sandbox",
        ]);
    }

    private function storage(): FilesystemAdapter
    {
        /** @var FilesystemAdapter $disk */
        $disk = Storage::disk(self::DISK);

        return $disk;
    }

    /** @return Builder<WorkReportAttachment> */
    private function all(WorkReport $record): Builder
    {
        return WorkReportAttachment::query()->where('company_id', $record->company_id)->where('work_report_id', $record->getKey());
    }

    /** @return Builder<WorkReportAttachment> */
    private function active(WorkReport $record): Builder
    {
        return $this->all($record)->whereNull('removed_at');
    }

    private function ensureEditable(WorkReport $record, CompanyMembership $actor, Request $request): void
    {
        abort_unless(WorkReportAccess::author($record, $actor), 403);
        abort_unless(in_array('update', WorkReportAccess::actions($record, $actor), true), 409, 'Report attachments are locked.');
        abort_unless($record->version === WorkReportInput::version($request), 409, 'The report has changed. Reload before editing.');
    }

    private function ensureCapacity(WorkReport $record, int $size): void
    {
        abort_if($this->active($record)->count() >= AttachmentInput::MAX_ACTIVE, 409, 'The report attachment limit has been reached.');
        abort_if($this->all($record)->count() >= AttachmentInput::MAX_RETAINED, 409, 'The report attachment history limit has been reached.');
        $total = (int) WorkReportAttachment::query()->where('company_id', $record->company_id)->sum('size_bytes');
        abort_if($total + $size > AttachmentInput::COMPANY_MAX_BYTES, 409, 'The company attachment storage limit has been reached.');
    }

    /** @return array<string, mixed> */
    private function listing(WorkReport $record, CompanyMembership $actor): array
    {
        return [
            'items' => $this->active($record)->orderBy('id')->get()->map(static fn (WorkReportAttachment $file): array => [
                'id' => $file->public_id,
                'category' => $file->category,
                'name' => $file->original_name,
                'mime_type' => $file->mime_type,
                'size_bytes' => $file->size_bytes,
                'added_version' => $file->added_version,
                'created_at' => $file->created_at?->toISOString(),
            ])->all(),
            'report_version' => $record->version,
            'editable' => in_array('update', WorkReportAccess::actions($record, $actor), true),
            'max_files' => AttachmentInput::MAX_ACTIVE,
            'max_file_bytes' => AttachmentInput::MAX_BYTES,
        ];
    }
}
