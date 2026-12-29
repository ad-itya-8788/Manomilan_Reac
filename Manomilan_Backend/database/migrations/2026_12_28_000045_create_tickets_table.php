<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tickets', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->string('ticket_no', 30);
            $table->unsignedBigInteger('application_id');
            $table->unsignedBigInteger('module_id');
            $table->unsignedBigInteger('user_id');
            $table->string('subject', 255);
            $table->longText('description');
            $table->string('category', 50);
            $table->enum('ticket_status', ['Open', 'In Progress', 'Resolved', 'Closed'])->nullable()->default('Open');
            $table->string('attachment', 255)->nullable();
            $table->boolean('status')->default(1);
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();
            $table->unsignedBigInteger('created_by_user_id')->nullable();
            $table->unsignedBigInteger('updated_by_user_id')->nullable();

            $table->index(['application_id'], 'tickets_application_id_foreign');
            $table->index(['created_by_user_id'], 'tickets_created_by_user_id_index');
            $table->index(['module_id'], 'tickets_module_id_foreign');
            $table->unique(['ticket_no'], 'tickets_ticket_no_unique');
            $table->index(['ticket_status'], 'tickets_ticket_status_index');
            $table->index(['updated_by_user_id'], 'tickets_updated_by_user_id_index');
            $table->index(['user_id', 'created_at'], 'tickets_user_created_index');
            $table->index(['status'], 'tickets_status_index');
            $table->index(['user_id', 'status'], 'tickets_user_status_index');

            $table->foreign('application_id', 'tickets_application_id_foreign')
                ->references('id')->on('applications')
                ->onUpdate('cascade')->onDelete('cascade');
            $table->foreign('module_id', 'tickets_module_id_foreign')
                ->references('id')->on('modules')
                ->onUpdate('cascade')->onDelete('cascade');
            $table->foreign('user_id', 'tickets_user_id_foreign')
                ->references('id')->on('users')
                ->onUpdate('cascade')->onDelete('cascade');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tickets');
    }
};
