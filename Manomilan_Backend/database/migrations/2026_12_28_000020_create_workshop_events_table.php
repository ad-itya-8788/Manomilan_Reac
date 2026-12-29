<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('workshop_events', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->string('workshop_code', 20);
            $table->string('title', 255);
            $table->text('description')->nullable();
            $table->date('start_date')->nullable();
            $table->date('end_date')->nullable();
            $table->char('currency', 3)->default('INR');
            $table->decimal('registration_fee', 10, 2)->default(0.00);
            $table->string('qr_image_path', 255);
            $table->string('status', 20)->default('active');
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();
            $table->unsignedBigInteger('created_by_user_id')->nullable();
            $table->unsignedBigInteger('updated_by_user_id')->nullable();

            $table->index(['created_by_user_id'], 'workshop_events_created_by_user_id_index');
            $table->index(['status', 'start_date'], 'workshop_events_status_start_date_index');
            $table->index(['updated_by_user_id'], 'workshop_events_updated_by_user_id_index');
            $table->unique(['workshop_code'], 'workshop_events_workshop_code_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('workshop_events');
    }
};
