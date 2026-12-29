<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('profile_education', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->unsignedBigInteger('profile_id');
            $table->string('education_level', 100)->nullable();
            $table->string('degree_name', 255)->nullable();
            $table->string('specialization', 255)->nullable();
            $table->string('university_name', 255)->nullable();
            $table->string('college_name', 255)->nullable();
            $table->year('passing_year')->nullable();
            $table->decimal('percentage', 5, 2)->nullable();
            $table->string('grade', 50)->nullable();
            $table->string('education_city', 191)->nullable();
            $table->text('additional_qualification')->nullable();
            $table->string('education_certificate', 500)->nullable();
            $table->timestamp('created_at')->nullable()->useCurrent();
            $table->timestamp('updated_at')->nullable()->useCurrent()->useCurrentOnUpdate();
            $table->unsignedBigInteger('created_by_user_id')->nullable();
            $table->unsignedBigInteger('updated_by_user_id')->nullable();

            $table->index(['profile_id'], 'idx_education_profile');
            $table->index(['created_by_user_id'], 'profile_education_created_by_user_id_index');
            $table->index(['updated_by_user_id'], 'profile_education_updated_by_user_id_index');

            $table->foreign('profile_id', 'profile_education_profile_id_foreign')
                ->references('id')->on('profiles')
                ->onUpdate('restrict')->onDelete('cascade');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('profile_education');
    }
};
