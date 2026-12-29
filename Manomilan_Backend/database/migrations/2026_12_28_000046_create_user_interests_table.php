<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('user_interests', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->unsignedBigInteger('user_id');
            $table->unsignedBigInteger('profile_id');
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();
            $table->string('status', 20)->default('pending');
            $table->unsignedBigInteger('created_by_user_id')->nullable();
            $table->unsignedBigInteger('updated_by_user_id')->nullable();

            $table->index(['created_by_user_id'], 'user_interests_created_by_user_id_index');
            $table->index(['profile_id', 'created_at'], 'user_interests_profile_created_index');
            $table->index(['updated_by_user_id'], 'user_interests_updated_by_user_id_index');
            $table->index(['user_id', 'created_at'], 'user_interests_user_created_index');
            $table->unique(['user_id', 'profile_id'], 'user_profile_unique');

            $table->foreign('profile_id', 'user_interests_profile_id_foreign')
                ->references('id')->on('profiles')
                ->onUpdate('restrict')->onDelete('cascade');
            $table->foreign('user_id', 'user_interests_user_id_foreign')
                ->references('id')->on('users')
                ->onUpdate('restrict')->onDelete('cascade');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('user_interests');
    }
};
