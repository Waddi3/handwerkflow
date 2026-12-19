<?php

declare(strict_types=1);

namespace App\Modules\Notifications\Http\Controllers;

use App\Modules\Companies\Models\Company;
use App\Modules\Companies\Support\CompanyAccess;
use App\Modules\Notifications\Support\NotificationInbox;
use App\Shared\Http\Responses\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;
use stdClass;

class NotificationController
{
    public function index(Request $request, Company $company): JsonResponse
    {
        $actor = CompanyAccess::operationalMembership($request, $company);
        $request->validate([
            'status' => ['sometimes', 'required', Rule::in(['all', 'unread'])],
            'page' => ['sometimes', 'integer', 'min:1', 'max:100000'],
        ]);
        $query = NotificationInbox::query($actor);
        $unread = (clone $query)->whereNull('read_at')->count();

        if ($request->string('status')->toString() === 'unread') {
            $query->whereNull('read_at');
        }

        $records = $query->orderByDesc('id')->paginate(20);

        return ApiResponse::success(data: [
            'items' => $records->getCollection()->map(static fn (stdClass $record): array => [
                'id' => $record->public_id,
                'type' => $record->type,
                'target_kind' => $record->target_kind,
                'target_id' => $record->target_id,
                'created_at' => Carbon::parse((string) $record->created_at, 'UTC')->toISOString(),
                'read_at' => $record->read_at === null ? null : Carbon::parse((string) $record->read_at, 'UTC')->toISOString(),
            ])->all(),
            'unread_count' => $unread,
            'pagination' => [
                'current_page' => $records->currentPage(),
                'last_page' => $records->lastPage(),
                'per_page' => $records->perPage(),
                'total' => $records->total(),
            ],
        ]);
    }

    public function unreadCount(Request $request, Company $company): JsonResponse
    {
        $actor = CompanyAccess::operationalMembership($request, $company);

        return ApiResponse::success(data: [
            'unread_count' => NotificationInbox::query($actor)->whereNull('read_at')->count(),
        ]);
    }

    public function read(Request $request, Company $company, string $notification): JsonResponse
    {
        $actor = CompanyAccess::operationalMembership($request, $company);
        $query = NotificationInbox::query($actor)->where('public_id', $notification);
        abort_unless((clone $query)->exists(), 404);

        $query->whereNull('read_at')->update(['read_at' => now('UTC')]);

        return ApiResponse::success(data: [
            'unread_count' => NotificationInbox::query($actor)->whereNull('read_at')->count(),
        ]);
    }

    public function readAll(Request $request, Company $company): JsonResponse
    {
        $actor = CompanyAccess::operationalMembership($request, $company);
        NotificationInbox::query($actor)->whereNull('read_at')->update(['read_at' => now('UTC')]);

        return ApiResponse::success(data: [
            'unread_count' => NotificationInbox::query($actor)->whereNull('read_at')->count(),
        ]);
    }
}
