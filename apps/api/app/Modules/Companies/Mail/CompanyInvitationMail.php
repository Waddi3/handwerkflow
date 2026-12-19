<?php

declare(strict_types=1);

namespace App\Modules\Companies\Mail;

use App\Shared\Mail\TransactionalMail;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

class CompanyInvitationMail extends Mailable
{
    public function __construct(
        public string $companyName,
        public string $acceptanceUrl,
        public ?string $recipientLocale = null,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: $this->mailData()['subject']);
    }

    public function content(): Content
    {
        return new Content(
            view: TransactionalMail::HTML_VIEW,
            text: TransactionalMail::TEXT_VIEW,
            with: $this->mailData(),
        );
    }

    /** @return array<string, string> */
    private function mailData(): array
    {
        return TransactionalMail::data(
            'invitation',
            $this->acceptanceUrl,
            $this->recipientLocale,
            ['company' => $this->companyName],
        );
    }
}
