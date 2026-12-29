<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('success_stories', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->string('groom_name', 255);
            $table->string('bride_name', 255);
            $table->date('marriage_date')->nullable();
            $table->string('city', 255)->nullable();
            $table->string('state', 255)->nullable();
            $table->string('groom_photo', 255)->nullable();
            $table->string('bride_photo', 255)->nullable();
            $table->string('couple_photo', 255)->nullable();
            $table->string('wedding_photo', 255)->nullable();
            $table->string('story_title', 255);
            $table->text('short_description')->nullable();
            $table->longText('full_story')->nullable();
            $table->text('family_message')->nullable();
            $table->tinyInteger('rating')->default(5);
            $table->boolean('is_featured')->default(0);
            $table->integer('display_order')->default(0);
            $table->enum('status', ['Active', 'Inactive'])->default('Active');
            $table->unsignedBigInteger('created_by')->nullable();
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();
            $table->timestamp('deleted_at')->nullable();
            $table->unsignedBigInteger('created_by_user_id')->nullable();
            $table->unsignedBigInteger('updated_by_user_id')->nullable();

            $table->index(['created_by_user_id'], 'success_stories_created_by_user_id_index');
            $table->index(['status', 'deleted_at', 'display_order'], 'success_stories_status_deleted_order_index');
            $table->index(['updated_by_user_id'], 'success_stories_updated_by_user_id_index');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('success_stories');
    }
};
