<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('profile_partner_preferences', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->unsignedBigInteger('profile_id');
            $table->string('preferred_religion', 255)->nullable();
            $table->unsignedInteger('age_from')->nullable();
            $table->unsignedInteger('age_to')->nullable();
            $table->string('height_from', 50)->nullable();
            $table->string('height_to', 50)->nullable();
            $table->string('preferred_education', 255)->nullable();
            $table->string('preferred_working_field', 255)->nullable();
            $table->string('working_partner', 255)->nullable();
            $table->string('expected_income', 255)->nullable();
            $table->string('family_type', 255)->nullable();
            $table->string('financial_background', 255)->nullable();
            $table->string('family_values', 255)->nullable();
            $table->string('preferred_caste', 255)->nullable();
            $table->string('preferred_sub_caste', 255)->nullable();
            $table->string('preferred_location', 255)->nullable();
            $table->string('preferred_country', 255)->nullable();
            $table->string('preferred_state', 255)->nullable();
            $table->string('preferred_city', 255)->nullable();
            $table->text('other_expectations')->nullable();
            $table->timestamp('created_at')->nullable()->useCurrent();
            $table->timestamp('updated_at')->nullable()->useCurrent()->useCurrentOnUpdate();
            $table->unsignedBigInteger('created_by_user_id')->nullable();
            $table->unsignedBigInteger('updated_by_user_id')->nullable();

            $table->index(['created_by_user_id'], 'profile_partner_preferences_created_by_user_id_index');
            $table->unique(['profile_id'], 'profile_partner_preferences_profile_id_unique');
            $table->index(['updated_by_user_id'], 'profile_partner_preferences_updated_by_user_id_index');

            $table->foreign('profile_id', 'profile_partner_preferences_profile_id_foreign')
                ->references('id')->on('profiles')
                ->onUpdate('restrict')->onDelete('cascade');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('profile_partner_preferences');
    }
};
