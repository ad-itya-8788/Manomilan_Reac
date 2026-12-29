<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('profiles', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->string('reg_id', 255)->nullable();
            $table->enum('groomorbride', ['Groom', 'Bride']);
            $table->string('full_name', 255);
            $table->string('email', 255)->nullable();
            $table->string('source_of_information', 255)->nullable();
            $table->string('phone', 20)->nullable();
            $table->date('birth_date')->nullable();
            $table->string('marital_status', 50)->nullable();
            $table->decimal('height_cm', 5, 2)->nullable();
            $table->decimal('weight_kg', 5, 2)->nullable();
            $table->boolean('has_spectacles')->nullable();
            $table->string('blood_group', 5)->nullable();
            $table->string('mother_tongue', 100)->nullable();
            $table->json('languages')->nullable();
            $table->text('special_cases')->nullable();
            $table->text('about_me')->nullable();
            $table->json('additional_photos')->nullable();
            $table->string('profile_photo', 255)->nullable();
            $table->string('full_body_photo', 255)->nullable();
            $table->string('half_body_photo', 255)->nullable();
            $table->string('selfie_photo', 255)->nullable();
            $table->json('candidate_photos')->nullable();
            $table->decimal('monthly_income', 15, 2)->nullable();
            $table->decimal('annual_income', 15, 2)->nullable();
            $table->text('personal_medical_history')->nullable();
            $table->text('current_medical_problems')->nullable();
            $table->text('medications')->nullable();
            $table->boolean('has_medical_history')->nullable();
            $table->string('birth_place', 255)->nullable();
            $table->time('birth_time')->nullable();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->string('creator_relation', 100)->nullable();
            $table->string('profile_creator_name', 255)->nullable();
            $table->json('addresses')->nullable();
            $table->enum('verification_status', ['Pending', 'Completed'])->default('Pending');
            $table->enum('status', ['active', 'deactive'])->default('active');
            $table->timestamp('created_at')->nullable()->useCurrent();
            $table->timestamp('updated_at')->nullable()->useCurrent()->useCurrentOnUpdate();
            $table->unsignedTinyInteger('profile_completion')->default(0);
            $table->unsignedBigInteger('created_by_user_id')->nullable();
            $table->unsignedBigInteger('updated_by_user_id')->nullable();

            $table->index(['birth_date'], 'idx_birth_date');
            $table->index(['created_by'], 'idx_created_by');
            $table->index(['full_name'], 'idx_full_name');
            $table->index(['groomorbride'], 'idx_gender');
            $table->index(['status'], 'idx_status');
            $table->index(['created_by_user_id'], 'profiles_created_by_user_id_index');
            $table->unique(['phone'], 'profiles_phone_unique');
            $table->unique(['reg_id'], 'profiles_reg_id_unique');
            $table->index(['status', 'birth_date'], 'profiles_status_birth_date_index');
            $table->index(['status', 'created_at'], 'profiles_status_created_at_index');
            $table->index(['status', 'groomorbride', 'created_at'], 'profiles_status_gender_created_index');
            $table->index(['status', 'reg_id'], 'profiles_status_reg_id_index');
            $table->index(['status', 'verification_status', 'created_at'], 'profiles_status_verification_created_index');
            $table->index(['updated_by_user_id'], 'profiles_updated_by_user_id_index');
            $table->index(['created_at'], 'profiles_created_at_index');
            $table->index(['status', 'groomorbride', 'birth_date'], 'profiles_status_gender_birth_index');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('profiles');
    }
};
