<!DOCTYPE html>
<html lang="{{ $mailLocale }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light">
    <meta name="supported-color-schemes" content="light">
    <title>{{ $subject }}</title>
</head>
<body style="margin:0;padding:0;background-color:#F6F8FB;color:#172033;font-family:Arial,Helvetica,sans-serif;-webkit-text-size-adjust:100%;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#F6F8FB" style="background-color:#F6F8FB;">
    <tr>
        <td align="center" style="padding:24px 12px;">
            <!--[if mso]><table role="presentation" width="600" align="center" cellspacing="0" cellpadding="0" border="0"><tr><td><![endif]-->
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#FFFFFF" style="max-width:600px;background-color:#FFFFFF;border:1px solid #E2E8F0;border-radius:12px;">
                <tr>
                    <td style="padding:24px 24px 20px;border-top:4px solid #0F766E;border-bottom:1px solid #E2E8F0;">
                        <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                            <tr>
                                @isset($message)
                                    <td valign="middle" style="padding-right:12px;">
                                        <img src="{{ $message->embed(resource_path('mail/brand-symbol.png')) }}" width="40" height="40" alt="" style="display:block;border:0;">
                                    </td>
                                @endisset
                                <td valign="middle" style="font-size:22px;font-weight:bold;color:#172B4D;">{{ $brandName }}</td>
                            </tr>
                        </table>
                        <p style="margin:12px 0 0;font-size:14px;line-height:21px;color:#59697E;">{{ $tagline }}</p>
                    </td>
                </tr>
                <tr>
                    <td style="padding:28px 24px;">
                        <h1 style="margin:0 0 16px;font-size:26px;line-height:34px;color:#172B4D;overflow-wrap:anywhere;word-wrap:break-word;">{{ $heading }}</h1>
                        <p style="margin:0 0 24px;font-size:16px;line-height:25px;overflow-wrap:anywhere;word-wrap:break-word;">{{ $intro }}</p>
                        <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                            <tr>
                                <td bgcolor="#0F766E" style="background-color:#0F766E;border-radius:8px;mso-padding-alt:14px 20px;">
                                    <a href="{{ $credentialUrl }}" style="display:inline-block;padding:14px 20px;color:#FFFFFF;font-size:16px;line-height:22px;font-weight:bold;text-decoration:none;mso-padding-alt:0;">{{ $button }}</a>
                                </td>
                            </tr>
                        </table>
                        <p style="margin:20px 0 0;padding:14px 16px;background-color:#F6F8FB;border-left:3px solid #0F766E;color:#172B4D;font-size:14px;line-height:22px;">{{ $expiry }}</p>
                        <p style="margin:24px 0 8px;color:#59697E;font-size:14px;line-height:22px;">{{ $fallback }}</p>
                        <p style="margin:0;font-size:13px;line-height:20px;word-break:break-all;overflow-wrap:anywhere;"><a href="{{ $credentialUrl }}" style="color:#0F766E;text-decoration:underline;word-break:break-all;">{{ $credentialUrl }}</a></p>
                        <p style="margin:24px 0 0;font-size:14px;line-height:22px;color:#59697E;">{{ $notice }}</p>
                    </td>
                </tr>
                <tr>
                    <td style="padding:20px 24px;border-top:1px solid #E2E8F0;font-size:13px;line-height:20px;color:#59697E;">{{ $footer }}</td>
                </tr>
            </table>
            <!--[if mso]></td></tr></table><![endif]-->
        </td>
    </tr>
</table>
</body>
</html>
