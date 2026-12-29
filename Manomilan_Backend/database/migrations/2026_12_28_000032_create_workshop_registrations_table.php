<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('workshop_registrations', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->unsignedBigInteger('workshop_event_id')->nullable();
            $table->string('full_name', 255);
            $table->string('mobile_number', 15);
            $table->string('whatsapp_number', 15);
            $table->date('date_of_birth');
            $table->string('education', 255);
            $table->string('city', 255);
            $table->string('district', 255);
            $table->enum('marital_status', ['Unmarried', 'Divorced', 'Widow', 'Widower']);
            $table->string('parent_name', 255);
            $table->string('parent_contact_number', 15);
            $table->string('payment_screenshot', 255);
            $table->string('transaction_id', 22);
            $table->string('legacy_transaction_id', 255)->nullable();
            $table->decimal('registration_fee', 10, 2)->nullable();
            $table->char('registration_currency', 3)->nullable();
            $table->boolean('consent')->default(0);
            $table->enum('status', ['Pending', 'Verified', 'Rejected'])->default('Pending');
            $table->text('remarks')->nullable();
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();
            $table->unsignedBigInteger('created_by_user_id')->nullable();
            $table->unsignedBigInteger('updated_by_user_id')->nullable();

            $table->index(['created_at'], 'workshop_registrations_created_at_index');
            $table->index(['created_by_user_id'], 'workshop_registrations_created_by_user_id_index');
            $table->index(['status', 'created_at'], 'workshop_registrations_status_created_index');
            $table->index(['updated_by_user_id'], 'workshop_registrations_updated_by_user_id_index');
            $table->index(['workshop_event_id'], 'workshop_registrations_workshop_event_id_foreign');

            $table->foreign('workshop_event_id', 'workshop_registrations_workshop_event_id_foreign')
                ->references('id')->on('workshop_events')
                ->onUpdate('restrict')->onDelete('set null');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('workshop_registrations');
    }
};
