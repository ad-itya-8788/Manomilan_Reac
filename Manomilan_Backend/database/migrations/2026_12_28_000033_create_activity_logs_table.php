<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('activity_logs', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->unsignedBigInteger('user_id')->nullable();
            $table->string('user_name_snapshot', 255)->nullable();
            $table->string('action', 100);
            $table->unsignedBigInteger('module_id')->nullable();
            $table->string('module_name_snapshot', 255)->nullable();
            $table->string('entity_type', 120)->nullable();
            $table->string('entity_id', 120)->nullable();
            $table->string('candidate_id', 120)->nullable();
            $table->json('old_values')->nullable();
            $table->json('new_values')->nullable();
            $table->text('description')->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->text('user_agent')->nullable();
            $table->string('request_method', 12)->nullable();
            $table->text('request_url')->nullable();
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();
            $table->string('platform', 4)->nullable();
            $table->string('result', 16)->default('success');

            $table->index(['action', 'created_at'], 'activity_logs_action_created_index');
            $table->index(['candidate_id', 'created_at'], 'activity_logs_candidate_id_created_at_index');
            $table->index(['created_at', 'action'], 'activity_logs_created_at_action_index');
            $table->index(['module_id', 'created_at'], 'activity_logs_module_created_index');
            $table->index(['platform'], 'activity_logs_platform_index');
            $table->index(['result'], 'activity_logs_result_index');
            $table->index(['user_id', 'created_at'], 'activity_logs_user_id_created_at_index');

            $table->foreign('module_id', 'activity_logs_module_id_foreign')
                ->references('id')->on('modules')
                ->onUpdate('restrict')->onDelete('set null');
            $table->foreign('user_id', 'activity_logs_user_id_foreign')
                ->references('id')->on('users')
                ->onUpdate('restrict')->onDelete('set null');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('activity_logs');
    }
};
