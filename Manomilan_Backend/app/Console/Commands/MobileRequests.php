<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class MobileRequests extends Command
{
    protected $signature = 'mobile:requests {--show= : Show the full text of one request} {--resolve= : Mark a request resolved after completing the requested action}';

    protected $description = 'Review pending mobile reports, feedback and account deletion requests';

    public function handle(): int
    {
        if ($id = $this->option('resolve')) {
            if (! ctype_digit($id)) {
                $this->error('Use a numeric request ID.');

                return self::FAILURE;
            }
            $updated = DB::table('candidate_safety_requests')->where('id', $id)->where('status', 'pending')->update(['status' => 'resolved', 'updated_at' => now()]);
            $this->info($updated ? 'Marked resolved. This command does not delete an account.' : 'No pending request found.');

            return $updated ? self::SUCCESS : self::FAILURE;
        }
        if ($id = $this->option('show')) {
            if (! ctype_digit($id)) {
                $this->error('Use a numeric request ID.');

                return self::FAILURE;
            }
            $row = DB::table('candidate_safety_requests')->find($id);
            if (! $row) {
                $this->error('Request not found.');

                return self::FAILURE;
            }
            $this->line(json_encode($row, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));

            return self::SUCCESS;
        }
        $rows = DB::table('candidate_safety_requests')->where('status', 'pending')->oldest('id')->limit(100)->get(['id', 'user_id', 'profile_id', 'type', 'created_at']);
        $this->table(['ID', 'User', 'Target profile', 'Type', 'Submitted'], $rows->map(fn ($row) => (array) $row));

        return self::SUCCESS;
    }
}
