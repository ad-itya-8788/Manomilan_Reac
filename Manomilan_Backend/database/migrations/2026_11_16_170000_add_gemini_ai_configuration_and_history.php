<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('website_settings', 'ai_settings')) {
            Schema::table('website_settings', function (Blueprint $table): void {
                $table->json('ai_settings')->nullable();
            });
        }

        if (! Schema::hasTable('ai_chat_sessions')) {
            Schema::create('ai_chat_sessions', function (Blueprint $table): void {
                $table->id();
                $table->char('token_hash', 64)->unique();
                $table->dateTime('started_at');
                $table->dateTime('last_activity_at');
                $table->dateTime('expires_at')->index();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('ai_chat_messages')) {
            Schema::create('ai_chat_messages', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('session_id')->constrained('ai_chat_sessions')->cascadeOnDelete();
                $table->string('role', 16);
                $table->text('content');
                $table->timestamps();
                $table->index(['session_id', 'id']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('ai_chat_messages');
        Schema::dropIfExists('ai_chat_sessions');

        if (Schema::hasColumn('website_settings', 'ai_settings')) {
            Schema::table('website_settings', function (Blueprint $table): void {
                $table->dropColumn('ai_settings');
            });
        }
    }
};
