<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('melava_pending_registrations', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->string('token', 64);
            $table->string('mobile', 10);
            $table->boolean('is_existing_website_user')->default(0);
            $table->unsignedBigInteger('user_id')->nullable();
            $table->unsignedBigInteger('profile_id')->nullable();
            $table->unsignedBigInteger('melava_campaign_id')->nullable();
            $table->string('melava_number', 20)->nullable();
            $table->longText('registration_data');
            $table->string('status', 20)->default('pending');
            $table->timestamp('expires_at')->nullable();
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();
            $table->unsignedBigInteger('created_by_user_id')->nullable();
            $table->unsignedBigInteger('updated_by_user_id')->nullable();

            $table->index(['melava_campaign_id'], 'melava_pending_campaign_id_index');
            $table->index(['expires_at'], 'melava_pending_expires_at_index');
            $table->index(['mobile'], 'melava_pending_mobile_index');
            $table->index(['mobile', 'status', 'id'], 'melava_pending_mobile_status_id_index');
            $table->index(['profile_id'], 'melava_pending_profile_id_foreign');
            $table->index(['created_by_user_id'], 'melava_pending_registrations_created_by_user_id_index');
            $table->index(['updated_by_user_id'], 'melava_pending_registrations_updated_by_user_id_index');
            $table->unique(['token'], 'melava_pending_token_unique');
            $table->index(['user_id'], 'melava_pending_user_id_foreign');

            $table->foreign('melava_campaign_id', 'melava_pending_campaign_id_foreign')
                ->references('id')->on('melava_campaigns')
                ->onUpdate('restrict')->onDelete('set null');
            $table->foreign('profile_id', 'melava_pending_profile_id_foreign')
                ->references('id')->on('profiles')
                ->onUpdate('restrict')->onDelete('cascade');
            $table->foreign('user_id', 'melava_pending_user_id_foreign')
                ->references('id')->on('users')
                ->onUpdate('restrict')->onDelete('set null');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('melava_pending_registrations');
    }
};
