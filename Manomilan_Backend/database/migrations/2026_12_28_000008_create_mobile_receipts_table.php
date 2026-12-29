<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('mobile_receipts', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->unsignedBigInteger('user_id');
            $table->string('fingerprint', 64);
            $table->timestamp('read_at')->nullable();
            $table->timestamp('ack_at')->nullable();
            $table->string('push', 255)->nullable();

            $table->unique(['user_id', 'fingerprint'], 'mobile_receipts_user_id_fingerprint_unique');
            $table->index(['fingerprint'], 'mobile_receipts_fingerprint_index');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('mobile_receipts');
    }
};
