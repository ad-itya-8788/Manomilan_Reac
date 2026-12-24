<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        DB::transaction(function (): void {
            $modules = DB::table('modules')->whereIn('module_key', [
                'candidate_chat', 'chat_support', 'chat_delete', 'chat_faq_management', 'chat_settings',
            ]);
            $ids = (clone $modules)->pluck('id');
            DB::table('module_permissions')->whereIn('module_id', $ids)->delete();

            // Keep historical audit and ticket references attached to their original modules.
            $modules->update(['status' => false, 'route' => null, 'frontend_routes' => null, 'api_prefixes' => null]);
        });

        Schema::dropIfExists('chat_messages');
        Schema::dropIfExists('chat_conversations');

        if (Schema::hasColumn('website_settings', 'chat_settings')) {
            Schema::table('website_settings', fn (Blueprint $table) => $table->dropColumn('chat_settings'));
        }
    }

    public function down(): void
    {
        throw new RuntimeException('Restore the Help & Support schema and records from a pre-migration backup.');
    }
};
