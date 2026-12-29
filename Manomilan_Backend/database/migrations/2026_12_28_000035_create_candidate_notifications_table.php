<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('candidate_notifications', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->unsignedBigInteger('user_id');
            $table->string('type', 80);
            $table->string('title', 255);
            $table->text('message')->nullable();
            $table->json('data')->nullable();
            $table->timestamp('read_at')->nullable();
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();
            $table->unsignedBigInteger('created_by_user_id')->nullable();
            $table->unsignedBigInteger('updated_by_user_id')->nullable();
            $table->string('event_key', 120)->nullable();
            $table->timestamp('dismissed_at')->nullable();
            $table->string('delivery', 16)->nullable();

            $table->index(['created_by_user_id'], 'candidate_notifications_created_by_user_id_index');
            $table->index(['updated_by_user_id'], 'candidate_notifications_updated_by_user_id_index');
            $table->index(['user_id', 'created_at'], 'candidate_notifications_user_id_created_at_index');
            $table->unique(['user_id', 'event_key'], 'candidate_notifications_user_id_event_key_unique');
            $table->index(['user_id', 'read_at', 'created_at'], 'candidate_notifications_user_read_created_index');
            $table->index(['user_id', 'dismissed_at', 'created_at'], 'notifications_user_visible_created_index');
            $table->index(['user_id', 'dismissed_at', 'read_at', 'created_at'], 'notifications_user_visible_read_created_index');
            $table->index(['delivery', 'read_at', 'id'], 'notifications_delivery_read_id_index');

            $table->foreign('user_id', 'candidate_notifications_user_id_foreign')
                ->references('id')->on('users')
                ->onUpdate('restrict')->onDelete('cascade');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('candidate_notifications');
    }
};
