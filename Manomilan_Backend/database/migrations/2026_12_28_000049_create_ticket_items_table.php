<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('ticket_items', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->unsignedBigInteger('ticket_id');
            $table->string('attachment', 255)->nullable();
            $table->string('title', 255);
            $table->longText('description')->nullable();
            $table->string('item_type', 30);
            $table->string('priority', 20);
            $table->string('severity', 20);
            $table->enum('ticket_status', ['Open', 'In Progress', 'Resolved', 'Closed'])->nullable()->default('Open');
            $table->boolean('status')->default(1);
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();
            $table->unsignedBigInteger('created_by_user_id')->nullable();
            $table->unsignedBigInteger('updated_by_user_id')->nullable();

            $table->index(['created_by_user_id'], 'ticket_items_created_by_user_id_index');
            $table->index(['item_type'], 'ticket_items_item_type_index');
            $table->index(['priority'], 'ticket_items_priority_index');
            $table->index(['severity'], 'ticket_items_severity_index');
            $table->index(['ticket_id', 'ticket_status', 'created_at'], 'ticket_items_ticket_status_created_index');
            $table->index(['ticket_status'], 'ticket_items_ticket_status_index');
            $table->index(['updated_by_user_id'], 'ticket_items_updated_by_user_id_index');

            $table->foreign('ticket_id', 'ticket_items_ticket_id_foreign')
                ->references('id')->on('tickets')
                ->onUpdate('cascade')->onDelete('cascade');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('ticket_items');
    }
};
