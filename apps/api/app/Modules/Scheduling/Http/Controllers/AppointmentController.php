<?php

declare(strict_types=1);

namespace App\Modules\Scheduling\Http\Controllers;

use App\Modules\Companies\Models\Company;
use App\Modules\Companies\Models\CompanyMembership;
use App\Modules\Companies\Support\CompanyAccess;
use App\Modules\Scheduling\Enums\AppointmentStatus;
use App\Modules\Scheduling\Http\Resources\AppointmentResource;
use App\Modules\Scheduling\Models\Appointment;
use App\Modules\Scheduling\Support\AppointmentAccess;
use App\Modules\Scheduling\Support\AppointmentHistory;
use App\Modules\Scheduling\Support\AppointmentInput;
use App\Modules\Scheduling\Support\AppointmentTime;
use App\Modules\Scheduling\Support\SchedulingGuard;
use App\Modules\WorkOrders\Models\WorkOrder;
use App\Modules\WorkOrders\Support\WorkOrderAccess;
use App\Shared\Http\Responses\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AppointmentController
{
    public function index(Request $request, Company $company): JsonResponse
    {
        $actor = CompanyAccess::operationalMembership($request, $company);
        $request->validate([
            'from' => ['required', 'date_format:Y-m-d'],
            'to' => ['required', 'date_format:Y-m-d', 'after:from'],
            'timezone' => ['required', 'string', 'max:64', 'timezone'],
            'status' => ['nullable', Rule::enum(AppointmentStatus::class)],
            'scope' => ['nullable', Rule::in(['all', 'mine'])],
            'work_order_id' => ['nullable', 'string', 'max:26'],
            'membership_id' => ['nullable', 'string', 'max:26'],
            'page' => ['sometimes', 'integer', 'min:1', 'max:100000'],
        ]);
        $timezone = $request->string('timezone')->toString();
        $from = AppointmentTime::local($request->string('from')->toString().'T00:00', $timezone, 'from');
        $to = AppointmentTime::local($request->string('to')->toString().'T00:00', $timezone, 'to');
        if ($to > $from->modify('+62 days')) {
            throw ValidationException::withMessages(['to' => ['The calendar range may include at most 62 days.']]);
        }

        $query = AppointmentAccess::query($company, $actor, $request->string('scope')->toString() === 'mine')
            ->where('starts_at', '<', AppointmentTime::utc($to))->where('ends_at', '>', AppointmentTime::utc($from));

        if ($request->filled('status')) {
            $query->where('status', $request->string('status')->toString());
        }
        if ($request->filled('work_order_id')) {
            $query->whereHas('workOrder', fn ($query) => $query->where('public_id', $request->string('work_order_id')->toString()));
        }
        if ($request->filled('membership_id')) {
            $query->whereHas('technician.membership', fn ($query) => $query->where('public_id', $request->string('membership_id')->toString()));
        }

        $records = $query->orderBy('starts_at')->orderBy('id')->paginate(50);

        return ApiResponse::success(data: [
            'items' => $records->getCollection()->map(fn (Appointment $record) => new AppointmentResource($record, $actor))->all(),
            'pagination' => [
                'current_page' => $records->currentPage(),
                'last_page' => $records->lastPage(),
                'per_page' => $records->perPage(),
                'total' => $records->total(),
            ],
        ]);
    }

    public function show(Request $request, Company $company, string $appointment): JsonResponse
    {
        $actor = CompanyAccess::operationalMembership($request, $company);
        $record = AppointmentAccess::record($company, $actor, $appointment);

        return ApiResponse::success(data: $this->detail($record, $actor));
    }

    public function store(Request $request, Company $company): JsonResponse
    {
        $resource = DB::transaction(function () use ($request, $company): AppointmentResource {
            $locked = CompanyAccess::lockCompany($company);
            $actor = CompanyAccess::operationalMembership($request, $locked, managerOnly: true);
            $request->validate(['work_order_id' => ['required', 'string', 'max:26']]);
            $order = WorkOrderAccess::record($locked, $actor, $request->string('work_order_id')->toString(), true);
            $profile = SchedulingGuard::profileForOrder($order);
            $fields = AppointmentInput::fields($request, $profile);
            SchedulingGuard::checkSlot($order, $profile, $fields['starts_at'], $fields['ends_at'], $fields['local_starts_at'], $fields['local_ends_at']);

            $user = CompanyAccess::verifiedUser($request);
            $record = new Appointment;
            $record->forceFill([
                ...$fields,
                'company_id' => $locked->getKey(),
                'work_order_id' => $order->getKey(),
                'technician_profile_id' => $profile->getKey(),
                'created_by' => $user->getKey(),
            ])->save();
            AppointmentHistory::record($record->refresh(), $user, 'create', null, null);

            return $this->detail($record, $actor);
        });

        return ApiResponse::success(data: $resource, status: 201);
    }

    public function reschedule(Request $request, Company $company, string $appointment): JsonResponse
    {
        $resource = DB::transaction(function () use ($request, $company, $appointment): AppointmentResource {
            $locked = CompanyAccess::lockCompany($company);
            $actor = CompanyAccess::operationalMembership($request, $locked, managerOnly: true);
            $record = AppointmentAccess::record($locked, $actor, $appointment, true);
            abort_unless($record->isOpen() && (string) $record->getRawOriginal('starts_at') > now('UTC')->format('Y-m-d H:i:s'),
                409, 'Only future scheduled appointments can be rescheduled.');
            $request->validate(['reason' => ['required', 'string', 'max:2000']]);
            $order = $record->workOrder;
            abort_unless($order instanceof WorkOrder, 409);
            $profile = SchedulingGuard::profileForOrder($order);
            abort_unless((string) $profile->getKey() === (string) $record->technician_profile_id, 409);
            $fields = AppointmentInput::fields($request, $profile);
            SchedulingGuard::checkSlot($order, $profile, $fields['starts_at'], $fields['ends_at'], $fields['local_starts_at'], $fields['local_ends_at'], $record);
            $previous = AppointmentHistory::snapshot($record);
            $record->forceFill($fields)->save();

            AppointmentHistory::record($record->refresh(), CompanyAccess::verifiedUser($request), 'reschedule', $previous, $request->string('reason')->toString());

            return $this->detail($record, $actor);
        });

        return ApiResponse::success(data: $resource);
    }

    public function cancel(Request $request, Company $company, string $appointment): JsonResponse
    {
        $resource = DB::transaction(function () use ($request, $company, $appointment): AppointmentResource {
            $locked = CompanyAccess::lockCompany($company);
            $actor = CompanyAccess::operationalMembership($request, $locked, managerOnly: true);
            $record = AppointmentAccess::record($locked, $actor, $appointment, true);
            abort_unless($record->isOpen(), 409, 'Only current or future scheduled appointments can be cancelled.');
            $request->validate(['reason' => ['required', 'string', 'max:2000']]);
            $previous = AppointmentHistory::snapshot($record);
            $user = CompanyAccess::verifiedUser($request);
            $reason = $request->string('reason')->toString();
            $record->forceFill([
                'status' => AppointmentStatus::Cancelled,
                'cancelled_at' => now(),
                'cancelled_by' => $user->getKey(),
                'cancellation_reason' => $reason,
            ])->save();
            AppointmentHistory::record($record->refresh(), $user, 'cancel', $previous, $reason);

            return $this->detail($record, $actor);
        });

        return ApiResponse::success(data: $resource);
    }

    private function detail(Appointment $record, CompanyMembership $actor): AppointmentResource
    {
        $record->refresh()->load(['workOrder.serviceRequest', 'technician.membership.user']);
        if (CompanyAccess::manager($actor)) {
            $record->load('events.actor');
        }

        return new AppointmentResource($record, $actor);
    }
}
