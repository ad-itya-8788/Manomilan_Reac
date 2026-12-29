<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('candidate_shortlists')) {
            return;
        }

        $mysql = in_array(DB::connection()->getDriverName(), ['mysql', 'mariadb'], true);
        if ($mysql && DB::table('information_schema.KEY_COLUMN_USAGE')
            ->where('REFERENCED_TABLE_SCHEMA', DB::connection()->getDatabaseName())
            ->where('REFERENCED_TABLE_NAME', 'candidate_shortlists')->exists()) {
            throw new RuntimeException('Resolve incoming shortlist references before merging.');
        }

        if ($mysql) {
            DB::statement('LOCK TABLES candidate_shortlists WRITE, profile_likes WRITE, users READ, profiles READ');
        }
        try {
            $source = DB::table('candidate_shortlists');
            if ($source->exists()) {
                $directory = 'private/backups/likes/'.Str::uuid();
                $disk = Storage::disk('local');
                foreach (['candidate_shortlists', 'profile_likes'] as $table) {
                    $rows = DB::table($table)->orderBy('id')->get();
                    $backup = json_encode([
                        'database' => DB::connection()->getDatabaseName(),
                        'schema' => $mysql ? DB::selectOne('SHOW CREATE TABLE '.$table) : null,
                        'rows' => $rows,
                    ], JSON_THROW_ON_ERROR);
                    $path = $directory.'/'.$table.'.json';
                    if (! $disk->put($path, $backup, 'private') || $disk->get($path) !== $backup) {
                        throw new RuntimeException('Like backup verification failed.');
                    }
                }

                $missing = $source->whereNotExists(fn ($q) => $q->selectRaw('1')->from('profile_likes')
                    ->whereColumn('profile_likes.user_id', 'candidate_shortlists.user_id')
                    ->whereColumn('profile_likes.profile_id', 'candidate_shortlists.profile_id'));
                $missing->orderBy('id')->chunkById(500, function ($rows) {
                    DB::table('profile_likes')->insert($rows->map(fn ($row) => [
                        'user_id' => $row->user_id, 'profile_id' => $row->profile_id,
                        'created_at' => $row->created_at, 'updated_at' => $row->created_at,
                    ])->all());
                });
                if ($missing->exists()) {
                    throw new RuntimeException('Shortlist merge incomplete.');
                }
            }
            Schema::drop('candidate_shortlists');
        } finally {
            if ($mysql) {
                DB::statement('UNLOCK TABLES');
            }
        }
    }

    public function down(): void
    {
        if (! Schema::hasTable('candidate_shortlists')) {
            (require __DIR__.'/2026_12_28_000038_create_candidate_shortlists_table.php')->up();
            DB::table('candidate_shortlists')->insertUsing(['user_id', 'profile_id', 'created_at'],
                DB::table('profile_likes')->selectRaw('user_id, profile_id, COALESCE(created_at, CURRENT_TIMESTAMP)'));
        }
    }
};
