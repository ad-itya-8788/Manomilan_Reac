<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $moduleId = DB::table('modules')
            ->where('module_key', 'candidate_chat')
            ->value('id');

        if (! $moduleId) {
            return;
        }

        DB::transaction(function () use ($moduleId): void {
            DB::table('module_permissions')
                ->where('module_id', $moduleId)
                ->delete();
            DB::table('modules')->where('id', $moduleId)->delete();
        });
    }

    public function down(): void
    {
        if (DB::table('modules')->where('module_key', 'candidate_chat')->exists()) {
            return;
        }

        $applicationId = DB::table('applications')->orderBy('id')->value('id');
        if (! $applicationId) {
            return;
        }

        $now = now();
        $moduleId = DB::table('modules')->insertGetId([
            'application_id' => $applicationId,
            'module_name' => 'Candidate Support Chat',
            'module_key' => 'candidate_chat',
            'route' => '/candidate/chat',
            'frontend_routes' => json_encode(['/candidate/chat']),
            'icon' => 'message-circle',
            'sort_order' => 204,
            'api_prefixes' => json_encode(['/chat', '/chat/*']),
            'description' => 'Allow candidates to chat with support and upload attachments.',
            'status' => true,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        foreach (DB::table('roles')->where('user_type', '21')->pluck('id') as $roleId) {
            DB::table('module_permissions')->insert([
                'role_id' => $roleId,
                'module_id' => $moduleId,
                'can_view' => true,
                'can_create' => true,
                'can_edit' => true,
                'can_delete' => false,
                'can_import' => false,
                'can_export' => true,
                'can_approve' => false,
                'can_manage' => false,
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }
    }
};
