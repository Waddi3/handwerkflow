<?php

declare(strict_types=1);

namespace App\Modules\Companies\Actions;

use App\Models\User;
use App\Modules\Companies\Enums\CompanyRole;
use App\Modules\Companies\Enums\InvitationNotificationStatus;
use App\Modules\Companies\Enums\MembershipStatus;
use App\Modules\Companies\Mail\CompanyInvitationMail;
use App\Modules\Companies\Models\Company;
use App\Modules\Companies\Models\CompanyInvitation;
use App\Modules\Companies\Models\CompanyMembership;
use App\Modules\Companies\Models\CompanyMembershipRole;
use App\Modules\Companies\Support\IssuedInvitation;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Throwable;

final class CompanyInvitationAction
{
    /**
     * Caller must hold the company row lock within a transaction
     * (or have inserted the company in that transaction).
     *
     * @param  list<string>  $roles
     */
    public function issue(
        Company $company,
        User $actor,
        string $email,
        array $roles,
        bool $initialAdmin = false,
    ): IssuedInvitation {
        abort_unless($company->isActive(), 409);

        $email = User::normalizeEmail($email);
        $roles = array_values(array_unique($roles));

        if ($initialAdmin) {
            abort_if(
                $company->memberships()
                    ->where('status', MembershipStatus::Active->value)
                    ->whereHas('roles', fn ($query) => $query->where('role', CompanyRole::CompanyAdmin->value))
                    ->exists(),
                409,
                'The company already has an active administrator.',
            );

            abort_if(
                CompanyInvitation::query()
                    ->where('company_id', $company->getKey())
                    ->where('is_initial_admin', true)
                    ->whereNull('revoked_at')
                    ->exists(),
                409,
                'An initial administrator invitation already exists.',
            );
        }

        $this->ensureNotMember($company, $email);

        abort_if(
            CompanyInvitation::query()
                ->where('company_id', $company->getKey())
                ->where('email', $email)
                ->whereNull('accepted_at')
                ->whereNull('revoked_at')
                ->exists(),
            409,
            'An unresolved invitation already exists.',
        );

        $invitation = new CompanyInvitation;
        $invitation->forceFill([
            'company_id' => $company->getKey(),
            'created_by' => $actor->getKey(),
            'email' => $email,
            'roles' => $roles,
            'is_initial_admin' => $initialAdmin,
        ]);

        return $this->rotateToken($invitation);
    }

    /**
     * Caller holds company and invitation row locks in the same transaction.
     */
    public function resend(Company $company, CompanyInvitation $invitation): IssuedInvitation
    {
        abort_unless($company->isActive() && $invitation->isUnresolved(), 409);

        abort_if(
            $invitation->last_issued_at->copy()->addMinute()->isFuture(),
            429,
            'Wait before requesting another invitation.',
            ['Retry-After' => '60'],
        );

        $this->ensureNotMember($company, $invitation->email);

        return $this->rotateToken($invitation);
    }

    public function revoke(CompanyInvitation $invitation): void
    {
        abort_unless($invitation->isUnresolved(), 409);

        $invitation->forceFill(['revoked_at' => now()])->save();
    }

    /**
     * Dispatch only after the transaction commits. A mailer acknowledgment is
     * not a guarantee that the email reached the recipient.
     */
    public function notify(Company $company, IssuedInvitation $issued): CompanyInvitation
    {
        $invitation = $issued->invitation;

        $url = rtrim((string) config('auth.frontend_url'), '/')
            .'/invitations/accept#'.http_build_query(['token' => $issued->token]);

        try {
            $recipient = User::query()->where('email', $invitation->email)->first();

            Mail::to($invitation->email)->send(
                new CompanyInvitationMail($company->name, $url, $recipient?->preferred_locale),
            );

            $status = InvitationNotificationStatus::Requested;
        } catch (Throwable $exception) {
            Log::warning('Company invitation notification failed.', [
                'invitation_id' => $invitation->public_id,
                'exception_type' => $exception::class,
            ]);

            $status = InvitationNotificationStatus::Failed;
        }

        // A competing resend must not inherit the result of an older delivery.
        CompanyInvitation::query()
            ->whereKey($invitation->getKey())
            ->where('token_hash', hash('sha256', $issued->token))
            ->update(['notification_status' => $status->value]);

        return $invitation->refresh();
    }

    public function accept(User $user, string $token): CompanyMembership
    {
        $hash = hash('sha256', $token);
        $candidate = CompanyInvitation::query()->where('token_hash', $hash)->first();

        abort_unless($candidate instanceof CompanyInvitation, 404);

        return DB::transaction(function () use ($candidate, $user, $hash): CompanyMembership {
            $company = Company::query()->whereKey($candidate->company_id)->lockForUpdate()->firstOrFail();

            $invitation = CompanyInvitation::query()
                ->where('company_id', $company->getKey())
                ->where('token_hash', $hash)
                ->lockForUpdate()
                ->first();

            abort_unless(
                $company->isActive()
                && $invitation instanceof CompanyInvitation
                && $invitation->isAcceptable()
                && $user->hasVerifiedEmail()
                && $invitation->email === User::normalizeEmail($user->email),
                404,
            );

            $this->ensureNotMember($company, $invitation->email);

            $membership = new CompanyMembership;
            $membership->forceFill([
                'company_id' => $company->getKey(),
                'user_id' => $user->getKey(),
                'status' => MembershipStatus::Active,
            ])->save();

            foreach ($invitation->roles as $role) {
                $membershipRole = new CompanyMembershipRole;
                $membershipRole->forceFill([
                    'company_membership_id' => $membership->getKey(),
                    'role' => CompanyRole::from($role),
                ])->save();
            }

            $invitation->forceFill([
                'accepted_at' => now(),
                'accepted_by' => $user->getKey(),
            ])->save();

            return $membership->load(['company', 'roles']);
        });
    }

    private function rotateToken(CompanyInvitation $invitation): IssuedInvitation
    {
        $token = bin2hex(random_bytes(32));

        $invitation->forceFill([
            'token_hash' => hash('sha256', $token),
            'expires_at' => now()->addDays(7),
            'last_issued_at' => now(),
            'notification_status' => InvitationNotificationStatus::Pending,
        ])->save();

        return new IssuedInvitation($invitation, $token);
    }

    private function ensureNotMember(Company $company, string $email): void
    {
        $user = User::query()->where('email', $email)->first();

        abort_if(
            $user instanceof User
            && $company->memberships()->where('user_id', $user->getKey())->exists(),
            409,
            'This account already has a company membership.',
        );
    }
}
