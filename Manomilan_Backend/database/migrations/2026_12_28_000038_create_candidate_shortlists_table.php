<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('candidate_shortlists', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->unsignedBigInteger('user_id');
            $table->unsignedBigInteger('profile_id');
            $table->timestamp('created_at')->useCurrent();

            $table->index(['profile_id'], 'candidate_shortlists_profile_id_foreign');
            $table->unique(['user_id', 'profile_id'], 'candidate_shortlists_user_id_profile_id_unique');

            $table->foreign('profile_id', 'candidate_shortlists_profile_id_foreign')
                ->references('id')->on('profiles')
                ->onUpdate('restrict')->onDelete('cascade');
            $table->foreign('user_id', 'candidate_shortlists_user_id_foreign')
                ->references('id')->on('users')
                ->onUpdate('restrict')->onDelete('cascade');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('candidate_shortlists');
    }
};
