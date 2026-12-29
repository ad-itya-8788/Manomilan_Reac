<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('website_downtime_settings', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->boolean('enabled')->default(0);
            $table->string('title', 150)->default('Scheduled Downtime');
            $table->text('message')->nullable();
            $table->dateTime('starts_at')->nullable();
            $table->dateTime('ends_at')->nullable();
            $table->boolean('show_countdown')->default(1);
            $table->string('contact_email', 150)->nullable();
            $table->string('contact_phone', 30)->nullable();
            $table->boolean('show_contact')->default(1);
            $table->string('display_location', 20)->default('both');
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();
            $table->unsignedBigInteger('created_by_user_id')->nullable();
            $table->unsignedBigInteger('updated_by_user_id')->nullable();

            $table->index(['created_by_user_id'], 'website_downtime_settings_created_by_user_id_index');
            $table->index(['updated_by_user_id'], 'website_downtime_settings_updated_by_user_id_index');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('website_downtime_settings');
    }
};
