<?php

declare(strict_types=1);

namespace App\Modules\Companies\Mail;

use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

class CompanyInvitationMail extends Mailable
{
    public function __construct(
        public string $companyName,
        public string $acceptanceUrl,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Einladung zu '.$this->companyName.' – '.(string) config('app.name'));
    }

    public function content(): Content
    {
        return new Content(text: 'mail.company-invitation');
    }
}
