<?php

declare(strict_types=1);

namespace App\Modules\Dashboard\Support;

use App\Modules\Companies\Models\Company;
use App\Modules\Companies\Models\CompanyMembership;
use App\Modules\Scheduling\Enums\AppointmentStatus;
use App\Modules\Scheduling\Support\AppointmentAccess;
use App\Modules\ServiceRequests\Models\ServiceRequest;
use App\Modules\Technicians\Support\TechnicianAccess;
use App\Modules\WorkOrders\Support\WorkOrderAccess;
use App\Modules\WorkReports\Support\WorkReportAccess;
use Illuminate\Support\Facades\DB;

final class WorkspaceDashboard
{
    /** @return array<string, mixed> */
    public static function build(Company $company, CompanyMembership $actor, bool $mine): array
    {
        $now = now('UTC');
        $end = $now->copy()->addDays(7);
        $orders = WorkOrderAccess::query($company, $actor);
        if ($mine) {
            $orders->where('assigned_membership_id', $actor->getKey());
        }
        $reports = WorkReportAccess::query($company, $actor, $mine);

        $appointments = AppointmentAccess::query($company, $actor, $mine)
            ->where('status', AppointmentStatus::Scheduled->value)
            ->where('ends_at', '>', $now->format('Y-m-d H:i:s'))
            ->where('starts_at', '<', $end->format('Y-m-d H:i:s'));

        $orderCounts = DashboardCounts::statuses((clone $orders)->toBase(), [
            'unassigned', 'assigned', 'in_progress', 'on_hold', 'completed', 'cancelled',
        ]);
        $reportCounts = DashboardCounts::statuses((clone $reports)->toBase(), [
            'draft', 'submitted', 'changes_requested', 'approved', 'voided',
        ]);

        $appointmentCount = (clone $appointments)->count();
        $upcoming = DashboardQueues::appointments($appointments);

        $common = [
            'generated_at' => $now->toISOString(),
            'appointment_window_ends_at' => $end->toISOString(),
        ];

        if ($mine) {
            return [
                ...$common,
                'scope' => 'mine',
                'metrics' => [
                    'work_orders_assigned' => $orderCounts['assigned'],
                    'work_orders_in_progress' => $orderCounts['in_progress'],
                    'work_orders_on_hold' => $orderCounts['on_hold'],
                    'work_orders_completed' => $orderCounts['completed'],
                    'appointments_next_7_days' => $appointmentCount,
                    'reports_draft' => $reportCounts['draft'],
                    'reports_changes_requested' => $reportCounts['changes_requested'],
                    'reports_submitted' => $reportCounts['submitted'],
                    'reports_approved' => $reportCounts['approved'],
                ],
                'queues' => [
                    'active_work_orders' => DashboardQueues::workOrders($orders->whereIn('status', ['assigned', 'in_progress', 'on_hold'])),
                    'reports_to_edit' => DashboardQueues::reports($reports->whereIn('status', ['draft', 'changes_requested'])),
                    'upcoming_appointments' => $upcoming,
                ],
            ];
        }

        $requests = ServiceRequest::query()->where('company_id', $company->getKey());
        $requestCounts = DashboardCounts::statuses((clone $requests)->toBase(), [
            'new', 'under_review', 'accepted', 'in_progress', 'on_hold', 'resolved', 'closed', 'rejected', 'cancelled',
        ]);

        $result = [
            ...$common,
            'scope' => 'company',
            'metrics' => [
                'customers_active' => DB::table('customers')->where('company_id', $company->getKey())->whereNull('archived_at')->count(),
                'requests_new' => $requestCounts['new'],
                'requests_under_review' => $requestCounts['under_review'],
                'requests_open' => $requestCounts['new'] + $requestCounts['under_review'] + $requestCounts['accepted'] + $requestCounts['in_progress'] + $requestCounts['on_hold'],
                'requests_resolved' => $requestCounts['resolved'],
                'work_orders_unassigned' => $orderCounts['unassigned'],
                'work_orders_active' => $orderCounts['unassigned'] + $orderCounts['assigned'] + $orderCounts['in_progress'] + $orderCounts['on_hold'],
                'work_orders_on_hold' => $orderCounts['on_hold'],
                'work_orders_completed' => $orderCounts['completed'],
                'appointments_next_7_days' => $appointmentCount,
                'reports_submitted' => $reportCounts['submitted'],
                'reports_changes_requested' => $reportCounts['changes_requested'],
                'technicians_assignable' => TechnicianAccess::assignableMemberships($company)->count(),
            ],
            'queues' => [
                'requests_to_review' => DashboardQueues::requests((clone $requests)->whereIn('status', ['new', 'under_review'])),
                'requests_to_close' => DashboardQueues::requests($requests->where('status', 'resolved')),
                'unassigned_work_orders' => DashboardQueues::workOrders($orders->where('status', 'unassigned')),
                'submitted_reports' => DashboardQueues::reports($reports->where('status', 'submitted')),
                'upcoming_appointments' => $upcoming,
            ],
        ];

        // Dispatchers have operational access but not access to the team/invitation directory.
        if (TechnicianAccess::administrator($actor)) {
            $members = DashboardCounts::statuses(DB::table('company_memberships')->where('company_id', $company->getKey()), [
                'active', 'inactive',
            ]);
            $result['team'] = [
                'active_memberships' => $members['active'],
                'inactive_memberships' => $members['inactive'],
                'pending_invitations' => DB::table('company_invitations')
                    ->where('company_id', $company->getKey())
                    ->whereNull('accepted_at')->whereNull('revoked_at')
                    ->where('expires_at', '>', $now)
                    ->count(),
            ];
        }

        return $result;
    }
}
