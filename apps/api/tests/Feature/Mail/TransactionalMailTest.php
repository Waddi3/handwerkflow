<?php

declare(strict_types=1);

use App\Models\User;
use App\Modules\Companies\Mail\CompanyInvitationMail;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Http\Request;
use Illuminate\Notifications\Channels\MailChannel;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Str;
use Symfony\Component\Mime\Email;

beforeEach(function () {
    config([
        'app.name' => 'HandwerkFlow',
        'mail.default' => 'array',
        'auth.frontend_url' => 'https://handwerkflow.example',
        'auth.defaults.passwords' => 'users',
        'auth.passwords.users.expire' => 45,
    ]);
});

it('sends localized multipart verification emails with an unchanged signed link', function (?string $locale, string $language, string $button) {
    $this->freezeTime();

    $user = (new User)->forceFill([
        'public_id' => (string) Str::ulid(),
        'email' => 'test@example.com',
        'preferred_locale' => $locale,
    ]);

    $notification = new VerifyEmail;
    $url = $notification->toMail($user)->actionUrl;
    expect($url)->toBeString();
    expect(URL::hasValidSignature(Request::create($url)))->toBeTrue();

    $sent = app(MailChannel::class)->send($user, $notification);
    expect($sent)->not->toBeNull();
    $email = $sent->getSymfonySentMessage()->getOriginalMessage();
    expect($email)->toBeInstanceOf(Email::class);
    expect($email->getHtmlBody())->toContain('lang="'.$language.'"', $button, e($url), 'cid:');
    expect($email->getTextBody())->toContain($button, $url, '60');
    expect($email->getAttachments())->toHaveCount(1);
})->with([
    'new account defaults to German' => [null, 'de', 'E-Mail-Adresse bestätigen'],
    'English account preference' => ['en', 'en', 'Verify email address'],
]);

it('sends localized multipart reset emails without changing fragment credentials', function (string $locale, string $button, string $expiry) {
    $user = (new User)->forceFill([
        'email' => 'max+mail@example.com',
        'preferred_locale' => $locale,
    ]);
    $token = 'test-reset-token';
    $notification = new ResetPassword($token);
    $url = $notification->toMail($user)->actionUrl;
    $expected = 'https://handwerkflow.example/reset-password#'.http_build_query([
        'token' => $token,
        'email' => $user->email,
    ]);
    expect($url)->toBe($expected);
    expect(parse_url($url, PHP_URL_QUERY))->toBeNull();

    $sent = app(MailChannel::class)->send($user, $notification);
    expect($sent)->not->toBeNull();
    $email = $sent->getSymfonySentMessage()->getOriginalMessage();
    expect($email)->toBeInstanceOf(Email::class);
    expect($email->getHtmlBody())->toContain('lang="'.$locale.'"', $button, e($expected), $expiry);
    expect($email->getTextBody())->toContain($button, $expected, $expiry);
})->with([
    ['de', 'Passwort zurücksetzen', '45 Minuten'],
    ['en', 'Reset password', '45 minutes'],
]);

it('sends localized multipart invitations with escaped company names and an embedded logo', function (?string $locale, string $language, string $button) {
    $company = 'Müller & Söhne <Test>';
    $url = 'https://handwerkflow.example/invitations/accept#token=test-token';
    $sent = Mail::mailer('array')->to('test@example.com')->send(new CompanyInvitationMail($company, $url, $locale));
    expect($sent)->not->toBeNull();
    $email = $sent->getSymfonySentMessage()->getOriginalMessage();
    expect($email)->toBeInstanceOf(Email::class);
    expect($email->getHtmlBody())->toContain('lang="'.$language.'"', $button, e($company), e($url), 'cid:');
    expect($email->getHtmlBody())->not->toContain($company);
    expect($email->getTextBody())->toContain($company, $url, $button);
    expect($email->getAttachments())->toHaveCount(1);
})->with([
    'unknown recipient' => [null, 'de', 'Einladung annehmen'],
    'English recipient' => ['en', 'en', 'Accept invitation'],
]);
