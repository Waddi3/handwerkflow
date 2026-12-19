<?php

declare(strict_types=1);

namespace App\Shared\Mail;

use Illuminate\Notifications\Messages\MailMessage;

final class TransactionalMail
{
    public const HTML_VIEW = 'mail.transactional';

    public const TEXT_VIEW = 'mail.transactional-text';

    public static function locale(?string $preference): string
    {
        return $preference === 'en' ? 'en' : 'de';
    }

    /**
     * @param  array<string, string|int>  $replace
     * @return array<string, string>
     */
    public static function data(string $kind, string $url, ?string $preference, array $replace = []): array
    {
        $locale = self::locale($preference);
        $brand = (string) config('app.name');
        $replace['brand'] = $brand;

        $data = [
            'mailLocale' => $locale,
            'brandName' => $brand,
            'credentialUrl' => $url,
        ];

        foreach (['tagline', 'fallback', 'footer'] as $key) {
            $data[$key] = (string) trans('transactional-mail.'.$key, $replace, $locale);
        }

        foreach (['subject', 'heading', 'intro', 'button', 'expiry', 'notice'] as $key) {
            $data[$key] = (string) trans('transactional-mail.'.$kind.'.'.$key, $replace, $locale);
        }

        return $data;
    }

    /** @param array<string, string|int> $replace */
    public static function notification(string $kind, string $url, ?string $preference, array $replace = []): MailMessage
    {
        $data = self::data($kind, $url, $preference, $replace);

        return (new MailMessage)
            ->subject($data['subject'])
            ->action($data['button'], $url)
            ->view([self::HTML_VIEW, self::TEXT_VIEW], $data);
    }
}
