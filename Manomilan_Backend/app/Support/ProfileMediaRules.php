<?php

namespace App\Support;

use Illuminate\Http\UploadedFile;

final class ProfileMediaRules
{
    private const IMAGE_MIME_TYPES = [
        'image/jpeg',
        'image/png',
        'image/webp',
        'image/gif',
        'image/bmp',
        'image/avif',
        'image/heic',
        'image/heif',
    ];

    private const VIDEO_MIME_TYPES = [
        'video/mp4',
        'video/quicktime',
        'video/webm',
        'video/x-m4v',
        'video/3gpp',
        'video/3gpp2',
        'video/x-msvideo',
        'video/x-matroska',
        'video/mpeg',
        'video/ogg',
    ];

    public static function imageRules(string $presence = 'required'): array
    {
        return [
            $presence,
            'file',
            'mimetypes:'.implode(',', self::IMAGE_MIME_TYPES),
            'max:5120',
        ];
    }

    public static function galleryItemRules(UploadedFile $file): array
    {
        if (str_starts_with((string) $file->getMimeType(), 'image/')) {
            return self::imageRules();
        }

        return self::videoRules();
    }

    public static function videoRules(): array
    {
        return [
            'required',
            'file',
            'mimetypes:'.implode(',', self::VIDEO_MIME_TYPES),
            'max:30720',
        ];
    }

    public static function videoExtension(UploadedFile $file): string
    {
        return match ($file->getMimeType()) {
            'video/quicktime' => 'mov',
            'video/webm' => 'webm',
            'video/x-m4v' => 'm4v',
            'video/3gpp' => '3gp',
            'video/3gpp2' => '3g2',
            'video/x-msvideo' => 'avi',
            'video/x-matroska' => 'mkv',
            'video/mpeg' => 'mpeg',
            'video/ogg' => 'ogv',
            default => 'mp4',
        };
    }
}
