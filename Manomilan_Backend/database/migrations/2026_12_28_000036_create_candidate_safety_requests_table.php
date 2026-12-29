<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('candidate_safety_requests', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->unsignedBigInteger('user_id');
            $table->unsignedBigInteger('profile_id')->nullable();
            $table->string('type', 30);
            $table->text('message');
            $table->string('status', 20)->default('pending');
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();

            $table->index(['profile_id'], 'candidate_safety_requests_profile_id_foreign');
            $table->index(['status'], 'candidate_safety_requests_status_index');
            $table->index(['user_id'], 'candidate_safety_requests_user_id_foreign');

            $table->foreign('profile_id', 'candidate_safety_requests_profile_id_foreign')
                ->references('id')->on('profiles')
                ->onUpdate('restrict')->onDelete('set null');
            $table->foreign('user_id', 'candidate_safety_requests_user_id_foreign')
                ->references('id')->on('users')
                ->onUpdate('restrict')->onDelete('cascade');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('candidate_safety_requests');
    }
};
