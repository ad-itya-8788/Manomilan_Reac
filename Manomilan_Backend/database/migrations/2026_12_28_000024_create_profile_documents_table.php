<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('profile_documents', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->unsignedBigInteger('profile_id');
            $table->string('aadhaar_card', 500)->nullable();
            $table->string('pan_card', 500)->nullable();
            $table->string('passport', 500)->nullable();
            $table->string('birth_certificate', 500)->nullable();
            $table->string('address_proof', 500)->nullable();
            $table->string('education_certificate', 500)->nullable();
            $table->string('profession_proof', 500)->nullable();
            $table->string('income_proof', 500)->nullable();
            $table->string('caste_certificate', 500)->nullable();
            $table->string('medical_fitness_certificate', 500)->nullable();
            $table->timestamp('created_at')->nullable()->useCurrent();
            $table->timestamp('updated_at')->nullable()->useCurrent()->useCurrentOnUpdate();
            $table->unsignedBigInteger('created_by_user_id')->nullable();
            $table->unsignedBigInteger('updated_by_user_id')->nullable();

            $table->index(['created_by_user_id'], 'profile_documents_created_by_user_id_index');
            $table->unique(['profile_id'], 'profile_documents_profile_id_unique');
            $table->index(['updated_by_user_id'], 'profile_documents_updated_by_user_id_index');

            $table->foreign('profile_id', 'profile_documents_profile_id_foreign')
                ->references('id')->on('profiles')
                ->onUpdate('restrict')->onDelete('cascade');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('profile_documents');
    }
};
