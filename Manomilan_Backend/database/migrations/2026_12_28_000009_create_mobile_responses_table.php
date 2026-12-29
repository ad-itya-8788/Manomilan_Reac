<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('mobile_responses', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->char('entry', 36);
            $table->unsignedBigInteger('user_id')->nullable();
            $table->unsignedBigInteger('version');
            $table->longText('answers');
            $table->longText('schema');
            $table->string('status', 255);
            $table->text('remarks')->nullable();
            $table->string('payment_ref', 255)->nullable();
            $table->timestamp('verified_at')->nullable();
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();
            $table->char('guest_key', 64)->nullable();
            $table->unsignedInteger('attempt')->default(1);

            $table->unique(['entry', 'guest_key', 'attempt'], 'mobile_responses_entry_guest_key_attempt_unique');
            $table->index(['entry', 'status'], 'mobile_responses_entry_status_index');
            $table->unique(['entry', 'user_id', 'attempt'], 'mobile_responses_entry_user_id_attempt_unique');
            $table->unique(['payment_ref'], 'mobile_responses_payment_ref_unique');
            $table->index(['user_id'], 'mobile_responses_user_id_index');
            $table->index(['guest_key'], 'mobile_responses_guest_key_index');
            $table->index(['entry', 'id'], 'mobile_responses_entry_id_index');
            $table->index(['status', 'updated_at'], 'mobile_responses_status_updated_index');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('mobile_responses');
    }
};
