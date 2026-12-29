<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('profile_melava_registrations', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->unsignedBigInteger('profile_id');
            $table->unsignedBigInteger('melava_campaign_id');
            $table->string('unique_id_number', 50)->nullable();
            $table->boolean('is_booklet_req')->default(0);
            $table->string('payment_screenshot', 500)->nullable();
            $table->boolean('payment_verified')->default(0);
            $table->timestamp('created_at')->nullable()->useCurrent();
            $table->timestamp('updated_at')->nullable()->useCurrent()->useCurrentOnUpdate();
            $table->string('booklet_payment_screenshot', 500)->nullable();
            $table->boolean('booklet_payment_verified')->default(0);
            $table->unsignedBigInteger('created_by_user_id')->nullable();
            $table->unsignedBigInteger('updated_by_user_id')->nullable();

            $table->index(['profile_id'], 'idx_melava_profile');
            $table->index(['is_booklet_req', 'created_at'], 'profile_melava_booklet_created_index');
            $table->index(['melava_campaign_id', 'created_at'], 'profile_melava_campaign_created_index');
            $table->index(['created_at'], 'profile_melava_created_at_index');
            $table->index(['payment_verified', 'created_at'], 'profile_melava_payment_created_index');
            $table->index(['profile_id', 'payment_verified'], 'profile_melava_profile_payment_index');
            $table->index(['created_by_user_id'], 'profile_melava_registrations_created_by_user_id_index');
            $table->unique(['profile_id', 'melava_campaign_id'], 'profile_melava_registrations_profile_campaign_unique');
            $table->unique(['unique_id_number'], 'profile_melava_registrations_unique_id_number_unique');
            $table->index(['updated_by_user_id'], 'profile_melava_registrations_updated_by_user_id_index');

            $table->foreign('melava_campaign_id', 'profile_melava_registrations_melava_campaign_id_foreign')
                ->references('id')->on('melava_campaigns')
                ->onUpdate('restrict')->onDelete('cascade');
            $table->foreign('profile_id', 'profile_melava_registrations_profile_id_foreign')
                ->references('id')->on('profiles')
                ->onUpdate('restrict')->onDelete('cascade');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('profile_melava_registrations');
    }
};
