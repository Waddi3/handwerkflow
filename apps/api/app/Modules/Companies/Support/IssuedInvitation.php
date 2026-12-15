<?php

declare(strict_types=1);

namespace App\Modules\Companies\Support;

use App\Modules\Companies\Models\CompanyInvitation;

final readonly class IssuedInvitation
{
    public function __construct(
        public CompanyInvitation $invitation,
        public string $token,
    ) {}
}
