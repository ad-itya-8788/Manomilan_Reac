<?php

namespace App\Services;

use App\Support\ProfileMediaRules;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Str;
use RuntimeException;

final class UploadStorage
{
    private const PRIVATE = ['melava_pending', 'introductions', 'mobile-private', 'candidate_documents', 'profile_documents', 'melava_birth_docs'];

    public static function disk(string $path): string
    {
        return in_array(explode('/', $path)[0], self::PRIVATE, true) ? 'local' : 'public';
    }

    public static function store(UploadedFile $file, string $feature, string $prefix = ''): string
    {
        return self::write($file, $feature, self::disk($feature), $prefix);
    }

    public function legacyFile(string $feature, string $name)
    {
        $disk = Storage::disk('public');
        $path = $feature.'/'.$name;
        abort_unless($disk->fileExists($path), 404);

        return $disk->response($path, null, ['X-Content-Type-Options' => 'nosniff']);
    }

    // Old Blade views store only the basename and supply the URL prefix themselves.
    public static function legacy(UploadedFile $file, string $feature): string
    {
        if (in_array($feature, ['workshop_payments', 'payment_screenshots', 'success_stories'], true)) {
            return basename(self::store($file, $feature));
        }
        $candidate = $feature === 'candidate_images';

        return basename(self::write($file, $candidate ? '' : $feature, $candidate ? 'candidate_requests' : 'legacy_uploads'));
    }

    private static function write(UploadedFile $file, string $feature, string $disk, string $prefix = ''): string
    {
        if (! preg_match('/^[a-z0-9_-]*$/iD', $feature.$prefix) || ($feature === '' && $disk !== 'candidate_requests')) {
            throw new RuntimeException('Invalid upload feature.');
        }
        $extension = $feature === 'introductions'
            ? ProfileMediaRules::videoExtension($file)
            : strtolower($file->extension() ?: 'bin');
        if (! preg_match('/^[a-z0-9]+$/D', $extension) || preg_match('/^(php|pht|phar|cgi|html|shtml|js$)/', $extension)) {
            throw new RuntimeException('Invalid upload extension.');
        }
        $storage = Storage::disk($disk);
        do {
            $name = $prefix.Str::uuid().'.'.$extension;
        } while ($storage->exists(trim($feature.'/'.$name, '/')));

        $path = $storage->putFileAs($feature, $file, $name) ?: throw new RuntimeException('Upload failed.');
        if (DB::transactionLevel()) {
            DB::afterRollBack(fn () => $storage->delete($path));
        }

        return $path;
    }

    public static function pending(string $path): bool
    {
        return (bool) preg_match('#^melava_pending/(?:[a-f0-9]{64}/)?[a-z0-9_-]+\.[a-z0-9]+$#iD', $path);
    }

    public static function source(string $path): string
    {
        $disk = self::disk($path);

        return $disk === 'local' && ! Storage::disk('local')->exists($path) ? 'public' : $disk;
    }

    public static function promote(string $path, string $feature): string
    {
        if (! self::pending($path)) {
            throw new RuntimeException('Invalid draft attachment.');
        }
        if (! preg_match('/\.(jpg|jpeg|png|pdf)$/iD', $path)) {
            throw new RuntimeException('Invalid draft attachment type.');
        }
        $source = Storage::disk(self::source($path));
        $target = Storage::disk(self::disk($feature));
        $stream = $source->readStream($path);
        if (! $stream) {
            throw new RuntimeException('Missing draft attachment.');
        }
        try {
            $new = $feature.'/'.Str::uuid().'.'.pathinfo($path, PATHINFO_EXTENSION);
            if ($target->exists($new) || ! $target->put($new, $stream)) {
                throw new RuntimeException('Draft attachment copy failed.');
            }
            if (DB::transactionLevel()) {
                DB::afterRollBack(fn () => $target->delete($new));
            }

            return $new;
        } finally {
            if (is_resource($stream)) {
                fclose($stream);
            }
        }
    }

    public static function removePending(array $files): void
    {
        foreach (Arr::flatten($files) as $path) {
            if (is_string($path) && self::pending($path)
                && ! DB::table('melava_pending_registrations')->where('registration_data', 'like', '%'.basename($path).'%')->exists()) {
                Storage::disk(self::source($path))->delete($path);
            }
        }
    }

    private const RELATED = [
        'profiles' => ['profile_photo', 'full_body_photo', 'half_body_photo', 'selfie_photo', 'additional_photos', 'candidate_photos'],
        'profile_documents' => ['aadhaar_card', 'pan_card', 'passport', 'birth_certificate', 'address_proof', 'education_certificate', 'profession_proof', 'income_proof', 'caste_certificate', 'medical_fitness_certificate'],
        'profile_education' => ['education_certificate'],
        'payment_screenshots' => ['screenshot_path'],
        'profile_melava_registrations' => ['payment_screenshot', 'booklet_payment_screenshot'],
        'melava_pending_registrations' => ['registration_data'],
    ];

    public static function candidateFiles(int $profileId): array
    {
        $paths = [];
        foreach (self::RELATED as $table => $fields) {
            foreach (DB::table($table)->where($table === 'profiles' ? 'id' : 'profile_id', $profileId)->get($fields) as $row) {
                foreach ((array) $row as $key => $value) {
                    if (! is_string($value)) {
                        continue;
                    }
                    $decoded = json_decode($value, true);
                    $files = $key === 'registration_data' ? ($decoded['_pending_files'] ?? []) : ($decoded ?? $value);
                    array_push($paths, ...Arr::flatten((array) $files));
                }
            }
        }
        foreach (Storage::disk('local')->files('introductions') as $video) {
            if (preg_match('#^introductions/\d+-'.$profileId.'-#', $video)) {
                $paths[] = $video;
            }
        }

        return $paths;
    }

    public static function removeUnused(array $paths): void
    {
        if (DB::transactionLevel()) {
            DB::afterCommit(fn () => self::removeUnused($paths));

            return;
        }
        foreach (array_unique(array_filter($paths, 'is_string')) as $path) {
            $path = preg_replace('#^/?(?:storage/|uploads/)?#', '', $path);
            if (! preg_match('#^(candidate_images|profile_photos|additional_photos|candidate_documents|profile_documents|melava_pending|melava_candidate_photos|melava_additional_photos|melava_birth_docs|payment_screenshots|booklet_payment_screenshots|introductions|temp_registration)/[^/\\\\]+\.[a-z0-9]+$#iD', $path)) {
                continue;
            }
            $name = basename($path);
            foreach (self::RELATED as $table => $fields) {
                $query = DB::table($table);
                foreach ($fields as $field) {
                    $query->orWhere($field, 'like', '%'.$name.'%');
                }
                if ($query->exists()) {
                    continue 2;
                }
            }
            Storage::disk(self::source($path))->delete($path);
        }
    }

    public static function deleteUnusedAttachment(?string $attachment): void
    {
        if (! $attachment || ! str_starts_with($attachment, 'uploads/tickets/')) {
            return;
        }

        $fileName = substr($attachment, strlen('uploads/tickets/'));
        if ($fileName === '' || basename($fileName) !== $fileName) {
            return;
        }
        if (
            \App\TicketComment::query()->where('attachment', $attachment)->exists()
            || \App\Ticket::query()->where('attachment', $attachment)->exists()
            || \App\TicketItem::query()->where('attachment', $attachment)->exists()
        ) {
            return;
        }

        $disk = Storage::disk('legacy_uploads');
        $path = 'tickets/'.$fileName;
        if ($disk->fileExists($path) && ! $disk->delete($path)) {
            report(new \RuntimeException('Unable to remove a ticket comment attachment.'));
        }
    }

    public static function preview(string $path): string
    {
        if (! self::pending($path) && ! preg_match('#^(candidate_documents|profile_documents|melava_birth_docs)/[^/]+$#D', $path)) {
            return '';
        }

        return url(URL::temporarySignedRoute('uploads.preview', now()->addMinutes(30), ['path' => $path], false));
    }

    public function download(Request $request)
    {
        $path = $request->query('path');
        abort_unless(is_string($path) && (self::pending($path) ||
            preg_match('#^(candidate_documents|profile_documents|melava_birth_docs)/[a-z0-9_. -]+$#iD', $path)), 404);
        $disk = Storage::disk(self::source($path));
        abort_unless($disk->fileExists($path), 404);

        return $disk->response($path, null, ['Cache-Control' => 'private, no-store', 'X-Content-Type-Options' => 'nosniff', 'Content-Security-Policy' => "default-src 'none'; sandbox"]);
    }
}
