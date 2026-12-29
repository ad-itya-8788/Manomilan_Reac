<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('payment_screenshots', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->unsignedBigInteger('profile_id');
            $table->string('screenshot_path', 255);
            $table->boolean('payment_verified')->default(0);
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();
            $table->json('payment_details')->nullable();
            $table->unsignedBigInteger('created_by_user_id')->nullable();
            $table->unsignedBigInteger('updated_by_user_id')->nullable();

            $table->index(['created_at'], 'payment_screenshots_created_at_index');
            $table->index(['created_by_user_id'], 'payment_screenshots_created_by_user_id_index');
            $table->index(['profile_id', 'created_at'], 'payment_screenshots_profile_created_index');
            $table->index(['profile_id', 'payment_verified', 'created_at'], 'payment_screenshots_profile_status_created_index');
            $table->index(['updated_by_user_id'], 'payment_screenshots_updated_by_user_id_index');

            $table->foreign('profile_id', 'payment_screenshots_profile_id_foreign')
                ->references('id')->on('profiles')
                ->onUpdate('restrict')->onDelete('cascade');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payment_screenshots');
    }
};
