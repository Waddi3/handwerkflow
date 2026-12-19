<?php

declare(strict_types=1);

return [
    'tagline' => 'Mehr Handwerk. Weniger Büro.',
    'fallback' => 'Falls die Schaltfläche nicht funktioniert, kopieren Sie diesen Link in Ihren Browser:',
    'footer' => 'Dies ist eine automatisch erstellte Nachricht von :brand.',
    'verification' => [
        'subject' => 'E-Mail-Adresse bestätigen – :brand',
        'heading' => 'Bestätigen Sie Ihre E-Mail-Adresse',
        'intro' => 'Willkommen bei :brand! Bestätigen Sie Ihre E-Mail-Adresse, um die Einrichtung Ihres Kontos abzuschließen.',
        'button' => 'E-Mail-Adresse bestätigen',
        'expiry' => 'Dieser Bestätigungslink ist 60 Minuten gültig.',
        'notice' => 'Wenn Sie kein Konto erstellt haben, können Sie diese Nachricht ignorieren.',
    ],
    'reset' => [
        'subject' => 'Passwort zurücksetzen – :brand',
        'heading' => 'Setzen Sie Ihr Passwort zurück',
        'intro' => 'Für Ihr :brand-Konto wurde ein neues Passwort angefordert. Über den folgenden Link können Sie ein neues Passwort festlegen.',
        'button' => 'Passwort zurücksetzen',
        'expiry' => 'Dieser Link ist :minutes Minuten gültig und kann nur einmal verwendet werden.',
        'notice' => 'Wenn Sie das Zurücksetzen nicht angefordert haben, ignorieren Sie diese Nachricht. Ihr Passwort bleibt unverändert.',
    ],
    'invitation' => [
        'subject' => 'Einladung zu :brand',
        'heading' => 'Sie wurden zu :company eingeladen',
        'intro' => 'Sie können dem Arbeitsbereich von :company bei :brand beitreten. Melden Sie sich mit der E-Mail-Adresse an, an die diese Einladung gesendet wurde, oder erstellen Sie ein Konto. Bestätigen Sie Ihre E-Mail-Adresse, falls erforderlich.',
        'button' => 'Einladung annehmen',
        'expiry' => 'Diese Einladung ist ab Ausstellung sieben Tage gültig und kann nur einmal angenommen werden.',
        'notice' => 'Wenn Sie diese Einladung nicht erwartet haben, können Sie diese Nachricht ignorieren.',
    ],
];
