<?php

declare(strict_types=1);

namespace App\Modules\ServiceRequests\Http\Controllers;

use App\Modules\Companies\Models\Company;
use App\Modules\ServiceRequests\Actions\ServiceRequestWorkflow;
use App\Modules\ServiceRequests\Enums\ServiceRequestStatus;
use App\Modules\ServiceRequests\Http\Resources\PublicServiceRequestTrackingResource;
use App\Modules\ServiceRequests\Models\ServiceRequest;
use App\Modules\ServiceRequests\Support\ServiceRequestAccess;
use App\Modules\ServiceRequests\Support\ServiceRequestInput;
use App\Shared\Http\Responses\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PublicServiceRequestController
{
    public function company(string $slug): JsonResponse
    {
        $company = ServiceRequestAccess::publicCompany($slug);

        return ApiResponse::success(data: [
            'name' => $company->name,
            'slug' => $company->slug,
            'email' => $company->email,
            'phone' => $company->phone,
        ]);
    }

    public function store(Request $request, string $slug): JsonResponse
    {
        $request->validate(['submission_key' => ['required', 'string', 'regex:/^[0-9a-f]{64}$/']]);
        $fields = ServiceRequestInput::publicSubmission($request);
        $fingerprint = hash('sha256', (string) json_encode($fields, JSON_THROW_ON_ERROR));

        return DB::transaction(function () use ($request, $slug, $fields, $fingerprint): JsonResponse {
            $company = ServiceRequestAccess::publicCompany($slug, true);

            // The browser generates a random 256-bit idempotency key. A separate server-derived
            // tracking credential prevents clients from choosing the actual bearer secret.
            $submissionKey = $request->string('submission_key')->toString();
            $keyHash = hash('sha256', $submissionKey);
            $secret = (string) config('app.key');
            abort_if($secret === '', 503);
            $token = hash_hmac('sha256', 'handwerkflow.service-request.tracking.v1:'.$company->public_id.':'.$submissionKey, $secret);
            $tokenHash = hash('sha256', $token);
            $existing = ServiceRequest::query()->where('company_id', $company->getKey())->where('submission_key_hash', $keyHash)->first();

            if ($existing instanceof ServiceRequest) {
                abort_unless(hash_equals((string) $existing->submission_fingerprint, $fingerprint), 409, 'This submission key was already used with different data.');

                // Already-issued links remain valid after APP_KEY rotation. Do not issue a
                // different credential or a duplicate request for an old submission key.
                abort_unless(hash_equals((string) $existing->tracking_token_hash, $tokenHash), 409, 'This request was already submitted. Use the original tracking link.');

                return $this->receipt($existing, $token, 200);
            }

            $record = new ServiceRequest;
            $record->forceFill([
                ...$fields,
                'company_id' => $company->getKey(),
                'source' => 'public',
                'status' => ServiceRequestStatus::NewRequest,
                'tracking_token_hash' => $tokenHash,
                'submission_key_hash' => $keyHash,
                'submission_fingerprint' => $fingerprint,
            ])->save();
            ServiceRequestWorkflow::created($record, null);

            return $this->receipt($record, $token, 201);
        });
    }

    public function track(Request $request): JsonResponse
    {
        $request->validate(['token' => ['required', 'string', 'regex:/^[0-9a-f]{64}$/']]);

        $record = ServiceRequest::query()
            ->where('tracking_token_hash', hash('sha256', $request->string('token')->toString()))
            ->with(['company', 'statusEvents'])
            ->firstOrFail();

        $company = $record->company;
        abort_unless($company instanceof Company && $company->isActive(), 404);

        return ApiResponse::success(data: new PublicServiceRequestTrackingResource($record));
    }

    private function receipt(ServiceRequest $record, string $token, int $status): JsonResponse
    {
        return ApiResponse::success(data: [
            'reference' => $record->public_id,
            // Use a fragment so the tracking secret is not part of the frontend HTTP request URL.
            'tracking_path' => '/track#token='.$token,
        ], status: $status);
    }
}
