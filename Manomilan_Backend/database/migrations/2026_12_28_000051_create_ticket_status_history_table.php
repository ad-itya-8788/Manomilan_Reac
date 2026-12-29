<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('ticket_status_history', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->unsignedBigInteger('ticket_id');
            $table->unsignedBigInteger('ticket_item_id')->nullable();
            $table->string('old_status', 30);
            $table->string('new_status', 30);
            $table->longText('remarks')->nullable();
            $table->unsignedBigInteger('changed_by')->nullable();
            $table->timestamp('created_at')->useCurrent();
            $table->unsignedBigInteger('created_by_user_id')->nullable();
            $table->unsignedBigInteger('updated_by_user_id')->nullable();

            $table->index(['ticket_item_id', 'created_at'], 'ticket_history_item_created_index');
            $table->index(['ticket_id', 'created_at'], 'ticket_history_ticket_created_index');
            $table->index(['changed_by'], 'ticket_status_history_changed_by_foreign');
            $table->index(['created_by_user_id'], 'ticket_status_history_created_by_user_id_index');
            $table->index(['updated_by_user_id'], 'ticket_status_history_updated_by_user_id_index');

            $table->foreign('changed_by', 'ticket_status_history_changed_by_foreign')
                ->references('id')->on('users')
                ->onUpdate('cascade')->onDelete('set null');
            $table->foreign('ticket_id', 'ticket_status_history_ticket_id_foreign')
                ->references('id')->on('tickets')
                ->onUpdate('cascade')->onDelete('cascade');
            $table->foreign('ticket_item_id', 'ticket_status_history_ticket_item_id_foreign')
                ->references('id')->on('ticket_items')
                ->onUpdate('cascade')->onDelete('cascade');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('ticket_status_history');
    }
};
