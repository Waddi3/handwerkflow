<?php

declare(strict_types=1);

return [
    'tagline' => 'More craftsmanship. Less paperwork.',
    'fallback' => 'If the button does not work, copy this link into your browser:',
    'footer' => 'This is an automated message from :brand.',
    'verification' => [
        'subject' => 'Verify your email address – :brand',
        'heading' => 'Verify your email address',
        'intro' => 'Welcome to :brand! Verify your email address to finish setting up your account.',
        'button' => 'Verify email address',
        'expiry' => 'This verification link is valid for 60 minutes.',
        'notice' => 'If you did not create an account, you can ignore this message.',
    ],
    'reset' => [
        'subject' => 'Reset your password – :brand',
        'heading' => 'Reset your password',
        'intro' => 'A password reset was requested for your :brand account. Use the link below to choose a new password.',
        'button' => 'Reset password',
        'expiry' => 'This link is valid for :minutes minutes and can only be used once.',
        'notice' => 'If you did not request a password reset, ignore this message. Your password will remain unchanged.',
    ],
    'invitation' => [
        'subject' => 'Invitation to :brand',
        'heading' => 'You have been invited to :company',
        'intro' => 'Join the :company workspace on :brand. Sign in with the email address that received this invitation, or create an account. Verify your email address if required.',
        'button' => 'Accept invitation',
        'expiry' => 'This invitation is valid for seven days from issue and can only be accepted once.',
        'notice' => 'If you were not expecting this invitation, you can ignore this message.',
    ],
];
