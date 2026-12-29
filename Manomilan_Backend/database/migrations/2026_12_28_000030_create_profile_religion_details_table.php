<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('profile_religion_details', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->unsignedBigInteger('profile_id');
            $table->string('religion', 191)->nullable();
            $table->string('caste', 191)->nullable();
            $table->string('sub_caste', 191)->nullable();
            $table->string('community', 191)->nullable();
            $table->string('horoscope', 100)->nullable();
            $table->boolean('horoscope_match_required')->nullable();
            $table->string('manglik_status', 100)->nullable();
            $table->string('rashi', 100)->nullable();
            $table->string('nakshatra', 100)->nullable();
            $table->string('charan', 50)->nullable();
            $table->string('nadi', 100)->nullable();
            $table->string('gan', 100)->nullable();
            $table->string('gotra', 191)->nullable();
            $table->timestamp('created_at')->nullable()->useCurrent();
            $table->timestamp('updated_at')->nullable()->useCurrent()->useCurrentOnUpdate();
            $table->unsignedBigInteger('created_by_user_id')->nullable();
            $table->unsignedBigInteger('updated_by_user_id')->nullable();

            $table->index(['created_by_user_id'], 'profile_religion_details_created_by_user_id_index');
            $table->index(['updated_by_user_id'], 'profile_religion_details_updated_by_user_id_index');
            $table->unique(['profile_id'], 'unique_profile_religion');

            $table->foreign('profile_id', 'profile_religion_details_profile_id_foreign')
                ->references('id')->on('profiles')
                ->onUpdate('restrict')->onDelete('cascade');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('profile_religion_details');
    }
};
