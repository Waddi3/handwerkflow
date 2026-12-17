<?php

declare(strict_types=1);

namespace App\Modules\WorkReports\Support;

use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

final class AttachmentInput
{
    public const MAX_BYTES = 10485760;

    public const MAX_ACTIVE = 10;

    public const MAX_RETAINED = 30;

    public const COMPANY_MAX_BYTES = 1073741824;

    private const EXTENSIONS = [
        'jpg' => 'image/jpeg',
        'jpeg' => 'image/jpeg',
        'png' => 'image/png',
        'webp' => 'image/webp',
        'pdf' => 'application/pdf',
    ];

    /** @return array{file: UploadedFile, name: string, mime: string, extension: string, category: string, size: int, sha256: string} */
    public static function upload(Request $request): array
    {
        $request->validate([
            'file' => ['required', 'file', 'max:10240'],
            'category' => ['required', Rule::in(['before', 'after', 'document', 'other'])],
        ]);

        $file = $request->file('file');
        abort_unless($file instanceof UploadedFile && $file->isValid(), 422);

        $extension = strtolower($file->getClientOriginalExtension());
        $mime = $file->getMimeType();
        $category = $request->string('category')->toString();
        $size = $file->getSize();
        $path = $file->getRealPath();

        if (! is_string($mime) || ! isset(self::EXTENSIONS[$extension]) || self::EXTENSIONS[$extension] !== $mime
            || $size === false || $size < 1 || $size > self::MAX_BYTES || $path === false
            || (in_array($category, ['before', 'after'], true) && ! str_starts_with($mime, 'image/'))) {
            throw ValidationException::withMessages(['file' => ['Choose a valid JPEG, PNG, WebP or PDF file. Before/after attachments must be images.']]);
        }

        if (str_starts_with($mime, 'image/')) {
            $image = @getimagesize($path);
            if ($image === false || $image['mime'] !== $mime || $image[0] < 1 || $image[1] < 1
                || $image[0] > 12000 || $image[1] > 12000 || $image[0] * $image[1] > 48000000) {
                throw ValidationException::withMessages(['file' => ['The image is invalid or its dimensions are too large.']]);
            }
        }

        $hash = hash_file('sha256', $path);
        abort_if($hash === false, 422, 'The upload could not be read.');

        // Do not trust the client filename for the storage path or response headers.
        $base = basename(str_replace('\\', '/', $file->getClientOriginalName()));
        $stem = Str::ascii(pathinfo($base, PATHINFO_FILENAME));
        $stem = trim((string) preg_replace('/[^A-Za-z0-9._ -]/', '_', $stem), ' .-_');
        $stem = substr($stem !== '' ? $stem : 'attachment', 0, 150);
        $name = $stem.'.'.$extension;

        return [
            'file' => $file,
            'name' => $name,
            'mime' => $mime,
            'extension' => $extension,
            'category' => $category,
            'size' => $size,
            'sha256' => $hash,
        ];
    }
}
