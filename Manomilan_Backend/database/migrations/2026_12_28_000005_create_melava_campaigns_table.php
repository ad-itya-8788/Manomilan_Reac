<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('melava_campaigns', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->string('melava_code', 20);
            $table->string('title', 255);
            $table->text('description')->nullable();
            $table->date('start_date')->nullable();
            $table->date('end_date')->nullable();
            $table->char('currency', 3)->default('INR');
            $table->decimal('registration_fee', 10, 2)->default(0.00);
            $table->boolean('booklet_available')->default(0);
            $table->decimal('booklet_fee', 10, 2)->default(0.00);
            $table->string('qr_image_path', 255)->nullable();
            $table->string('status', 20)->default('active');
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();
            $table->unsignedBigInteger('created_by_user_id')->nullable();
            $table->unsignedBigInteger('updated_by_user_id')->nullable();

            $table->index(['created_by_user_id'], 'melava_campaigns_created_by_user_id_index');
            $table->unique(['melava_code'], 'melava_campaigns_melava_code_unique');
            $table->index(['status', 'id'], 'melava_campaigns_status_id_index');
            $table->index(['status', 'start_date'], 'melava_campaigns_status_start_date_index');
            $table->index(['updated_by_user_id'], 'melava_campaigns_updated_by_user_id_index');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('melava_campaigns');
    }
};
