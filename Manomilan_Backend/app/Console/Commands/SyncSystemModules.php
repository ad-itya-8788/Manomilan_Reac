<?php

namespace App\Console\Commands;

use App\Support\ModuleRegistry;
use Illuminate\Console\Command;

class SyncSystemModules extends Command
{
    protected $signature = 'system:sync-modules';
    protected $description = 'Synchronize code-owned module metadata without granting permissions or deleting history';
    public function handle(): int
    {
        $this->info(json_encode(ModuleRegistry::sync(), JSON_THROW_ON_ERROR));
        return self::SUCCESS;
    }
}
