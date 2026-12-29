<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('ticket_comments', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->unsignedBigInteger('ticket_id');
            $table->unsignedBigInteger('ticket_item_id')->nullable();
            $table->string('comment_by', 30);
            $table->unsignedBigInteger('user_id');
            $table->longText('comment');
            $table->string('attachment', 255)->nullable();
            $table->boolean('is_internal')->default(0);
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();
            $table->unsignedBigInteger('created_by_user_id')->nullable();
            $table->unsignedBigInteger('updated_by_user_id')->nullable();

            $table->index(['comment_by'], 'ticket_comments_comment_by_index');
            $table->index(['created_by_user_id'], 'ticket_comments_created_by_user_id_index');
            $table->index(['is_internal'], 'ticket_comments_is_internal_index');
            $table->index(['ticket_id', 'created_at'], 'ticket_comments_ticket_created_index');
            $table->index(['ticket_item_id'], 'ticket_comments_ticket_item_id_foreign');
            $table->index(['updated_by_user_id'], 'ticket_comments_updated_by_user_id_index');
            $table->index(['user_id'], 'ticket_comments_user_id_index');
            $table->index(['ticket_id', 'is_internal', 'created_at'], 'ticket_comments_ticket_public_created_index');

            $table->foreign('ticket_id', 'ticket_comments_ticket_id_foreign')
                ->references('id')->on('tickets')
                ->onUpdate('cascade')->onDelete('cascade');
            $table->foreign('ticket_item_id', 'ticket_comments_ticket_item_id_foreign')
                ->references('id')->on('ticket_items')
                ->onUpdate('cascade')->onDelete('cascade');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('ticket_comments');
    }
};
