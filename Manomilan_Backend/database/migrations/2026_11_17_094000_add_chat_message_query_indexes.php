<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    private const INDEXES = [
        'chat_messages_conversation_sender_read_deleted_index' => [
            'conversation_id',
            'sender_type',
            'is_read',
            'is_deleted',
        ],
        'chat_messages_sender_read_deleted_conversation_index' => [
            'sender_type',
            'is_read',
            'is_deleted',
            'conversation_id',
        ],
    ];

    public function up(): void
    {
        foreach (self::INDEXES as $indexName => $columns) {
            if (! Schema::hasIndex('chat_messages', $columns)) {
                Schema::table('chat_messages', static function (Blueprint $table) use ($indexName, $columns): void {
                    $table->index($columns, $indexName);
                });
            }
        }
    }

    public function down(): void
    {
        foreach (array_keys(self::INDEXES) as $indexName) {
            if (Schema::hasIndex('chat_messages', $indexName)) {
                Schema::table('chat_messages', static function (Blueprint $table) use ($indexName): void {
                    $table->dropIndex($indexName);
                });
            }
        }
    }
};
