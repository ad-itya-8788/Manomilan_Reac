<?php

namespace App\Console\Commands;

use App\Services\UploadStorage;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;

class FlattenUploads extends Command
{
    protected $signature = 'uploads:flatten {--dry-run} {--apply} {--cleanup} {--batch= : Resume a verified cleanup in independent batches, e.g. 1/4}';

    protected $description = 'Plan or verify and flatten legacy uploads. Run offline with a database backup.';

    private const JOURNAL = 'private/upload-migration.json';

    private array $paths = [];

    public function handle(): int
    {
        $batch = $this->option('batch');
        if ($batch && (! $this->option('cleanup') || ! preg_match('#^([1-9][0-9]*)/([1-9][0-9]*)$#D', $batch, $parts) || $parts[1] > $parts[2])) {
            throw new RuntimeException('Use --batch=1/4 with --cleanup.');
        }
        $apply = $this->option('apply') && ! $this->option('dry-run');
        $local = Storage::disk('local');
        $this->paths = [];
        $reserved = [];
        $journal = $local->exists(self::JOURNAL)
            ? json_decode($local->get(self::JOURNAL), true, flags: JSON_THROW_ON_ERROR) : [];
        $previousJournal = $journal;
        $plan = [];
        foreach (['public', 'local'] as $disk) {
            $source = Storage::disk($disk);
            foreach ($source->allFiles($disk === 'local' ? 'introductions' : '') as $old) {
                if (str_starts_with(basename($old), '.')) {
                    continue;
                }
                $folder = dirname($old);
                $prefix = '';
                if ($disk === 'local') {
                    if (! preg_match('#^introductions/(\d+)/(\d+)\.\w+$#D', $old, $match)) {
                        continue;
                    }
                    $folder = 'introductions';
                    $owner = DB::table('users')->where('id', $match[1])->where('profile_id', $match[2])->exists();
                    $prefix = $owner ? $match[1].'-'.$match[2].'-' : 'unassigned-';
                } elseif ($folder === 'workshop-events/qr') {
                    $folder = 'workshop_qr';
                } elseif (str_contains($folder, '/')) {
                    $folder = preg_replace('#^(?:uploads/manomilan documents/)?(?:public/)?#', '', $folder);
                    $folder = preg_replace('#^uploads/(?=[a-z_]+$)#', '', $folder);
                    $folder = preg_replace('#^(melava_pending|profile_photos|candidate_images|candidate_documents|profile_documents|additional_photos|payment_screenshots|booklet_payment_screenshots|workshop_payments|success_stories|website-upcoming-events|application-media|temp_registration|melava_candidate_photos|melava_additional_photos|melava_birth_docs)/.+$#', '$1', $folder);
                    if (! preg_match('#^[a-z0-9_-]+$#iD', $folder)) {
                        $this->warn("Unmapped folder: $folder");

                        continue;
                    }
                } elseif (UploadStorage::disk($folder) === 'public') {
                    continue;
                }
                $key = $disk.'/'.$old;
                $ext = pathinfo($old, PATHINFO_EXTENSION);
                if ($ext && ! preg_match('/^(jpg|jpeg|png|webp|gif|pdf|heic|mp4|mov|webm|m4v|avi|3gp|3g2|mkv|mpeg|ogv|bmp)$/iD', $ext)) {
                    throw new RuntimeException('Review unsupported file type: '.$ext);
                }
                $target = UploadStorage::disk($folder);
                $dest = Storage::disk($target);
                $new = $journal[$key] ?? $folder.'/'.basename($old);
                if (! isset($journal[$key]) && ($prefix || $folder === 'melava_pending' || $dest->exists($new) || isset($reserved[$new]))) {
                    $new = $folder.'/'.$prefix.Str::uuid().($ext ? '.'.$ext : '');
                }
                if (dirname($new) !== $folder || isset($reserved[$new]) || ($target === $disk && $new === $old)) {
                    throw new RuntimeException('Invalid or conflicting migration journal entry.');
                }
                $reserved[$new] = true;
                $journal[$key] = $new;
                $plan[] = [$disk, $old, $target, $new];
                if ($old !== $new) {
                    $this->paths[$old] = $new;
                }
            }
        }
        $this->info(DB::connection()->getDatabaseName().' files planned: '.count($plan));
        if (! $plan) {
            if ($apply && $this->option('cleanup')) {
                $this->pruneEmptyDirectories();
            }
            return self::SUCCESS;
        }
        if (! $apply) {
            $this->info('Database fields to update: '.$this->references(false));

            return self::SUCCESS;
        }
        if ($this->option('cleanup') && $this->references(false) === 0 && $journal === $previousJournal) {
            // Resume a verified copy pass without rewriting files or touching database rows.
            if ($batch) {
                $plan = array_filter($plan, fn ($entry) => crc32($entry[1]) % $parts[2] === (int) $parts[1] - 1);
                $this->info('Batch '.$batch.' files: '.count($plan));
            }
            return $this->cleanup($plan);
        }
        if ($batch) {
            throw new RuntimeException('Run --apply first to verify all copies and database references.');
        }
        if (! $local->put(self::JOURNAL, json_encode($journal, JSON_THROW_ON_ERROR))) {
            throw new RuntimeException('Journal write failed.');
        }
        foreach ($plan as [$disk, $old, $target, $new]) {
            $source = Storage::disk($disk);
            $dest = Storage::disk($target);
            if (! $dest->exists($new)) {
                $stream = $source->readStream($old);
                if (! $stream || ! $dest->put($new, $stream)) {
                    throw new RuntimeException('Copy failed.');
                }
                if (is_resource($stream)) {
                    fclose($stream);
                }
            }
            $this->verify($source->path($old), $dest->path($new));
        }
        $updated = DB::transaction(function () {
            $count = $this->references(true);
            if ($this->references(false)) {
                throw new RuntimeException('References remain.');
            }

            return $count;
        });
        $this->info("Verified copies. Updated fields: $updated");

        return $this->option('cleanup') ? $this->cleanup($plan) : self::SUCCESS;
    }

    private function cleanup(array $plan): int
    {
        if ($this->references(false)) {
            throw new RuntimeException('References remain after commit.');
        }
        $dirs = [];
        foreach ($plan as [$disk, $old, $target, $new]) {
            $source = Storage::disk($disk);
            $this->verify($source->path($old), Storage::disk($target)->path($new));
            if ($disk === 'local' && str_starts_with($old, 'introductions/')
                && preg_match('#^introductions/(\d+)/(\d+)\.#', $old, $ids)
                && ! str_starts_with($new, 'introductions/unassigned-')
                && ! DB::table('users')->where('id', $ids[1])->where('profile_id', $ids[2])->exists()) {
                throw new RuntimeException('Introduction owner has changed. Review the private journal.');
            }
            if (! $source->delete($old)) {
                throw new RuntimeException('Source removal failed.');
            }
            for ($dir = dirname($old); str_contains($dir, '/'); $dir = dirname($dir)) {
                $dirs[$source->path($dir)] = true;
            }
        }
        krsort($dirs);
        foreach (array_keys($dirs) as $dir) {
            if (is_dir($dir) && @scandir($dir) === ['.', '..']) {
                if (! @rmdir($dir) && is_dir($dir)) $this->warn('Skipped non-empty or locked directory.');
            }
        }
        $this->info('Verified originals removed.');

        return self::SUCCESS;
    }

    private function pruneEmptyDirectories(): void
    {
        foreach (['public' => '', 'local' => 'introductions'] as $name => $root) {
            $disk = Storage::disk($name);
            $directories = $disk->allDirectories($root);
            rsort($directories);
            foreach ($directories as $dir) {
                if (! str_contains($dir, '/') && ! in_array($dir, ['public', 'melava_pending', 'candidate_documents', 'profile_documents', 'melava_birth_docs'], true)) {
                    continue;
                }
                $path = $disk->path($dir);
                if (! is_link($path) && scandir($path) === ['.', '..']) {
                    rmdir($path);
                }
            }
        }
    }

    private function verify(string $source, string $target): void
    {
        $hash = hash_file('sha256', $source);
        if (! $hash || $hash !== hash_file('sha256', $target)) {
            throw new RuntimeException('File verification failed.');
        }
    }

    private function references(bool $write): int
    {
        $count = 0;
        $columns = DB::select("select table_name as tbl, column_name as col from information_schema.columns
            where table_schema = database() and data_type in ('varchar','text','longtext','mediumtext','json','char')");
        foreach (collect($columns)->groupBy('tbl') as $table => $fields) {
            $names = $fields->pluck('col')->all();
            $hasId = Schema::hasColumn($table, 'id');
            if ($hasId) {
                $names[] = 'id';
            }
            foreach (DB::table($table)->select(array_unique($names))->cursor() as $row) {
                foreach ($fields as $field) {
                    $column = $field->col;
                    $value = $row->$column;
                    if (! is_string($value) || ! str_contains($value, '/')) {
                        continue;
                    }
                    $plain = str_replace('\/', '/', $value);
                    $changed = strtr($plain, $this->paths);
                    if ($changed === $plain) {
                        continue;
                    }
                    if (! $hasId || in_array($table, ['activity_logs', 'sessions', 'jobs', 'cache'], true)) {
                        throw new RuntimeException("Manual review required for $table.$column");
                    }
                    if ($write && DB::table($table)->where('id', $row->id)->where($column, $value)->update([$column => $changed]) !== 1) {
                        throw new RuntimeException('Concurrent update. Please retry offline.');
                    }
                    if ($write && DB::table($table)->where('id', $row->id)->value($column) !== $changed) {
                        throw new RuntimeException("Failed to verify $table.$column");
                    }
                    $count++;
                }
            }
        }

        return $count;
    }
}
