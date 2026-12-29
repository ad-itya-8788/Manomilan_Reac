<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('system_access_settings', function (Blueprint $table): void {
            $table->unsignedInteger('id');
            $table->json('settings');
            $table->unsignedBigInteger('version')->default(1);
            $table->unsignedBigInteger('updated_by')->nullable();
            $table->timestamp('updated_at')->nullable();

            $table->primary(['id']);
            $table->index(['updated_by'], 'system_access_settings_updated_by_foreign');

            $table->foreign('updated_by', 'system_access_settings_updated_by_foreign')
                ->references('id')->on('users')
                ->onUpdate('restrict')->onDelete('set null');
        });

        DB::table('system_access_settings')->insert([
            'id' => 1,
            'settings' => json_encode(['sync_seconds' => 30, 'admin_session_minutes' => 480, 'password_min_length' => 6]),
            'version' => 1, 'updated_at' => now(),
        ]);
    }

    public function down(): void
    {
        Schema::dropIfExists('system_access_settings');
    }
};
