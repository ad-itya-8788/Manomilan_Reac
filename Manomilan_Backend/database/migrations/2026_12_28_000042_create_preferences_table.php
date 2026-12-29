<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('preferences', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->unsignedBigInteger('user_id');
            $table->string('preferred_religion', 255)->nullable();
            $table->string('preferred_caste', 255)->nullable();
            $table->string('preferred_sub_caste', 255)->nullable();
            $table->integer('age_from')->nullable();
            $table->integer('age_to')->nullable();
            $table->string('height_from', 255)->nullable();
            $table->string('height_to', 255)->nullable();
            $table->string('preferred_education', 255)->nullable();
            $table->string('working_partner', 255)->nullable();
            $table->string('preferred_working_field', 255)->nullable();
            $table->string('expected_income', 255)->nullable();
            $table->string('family_type', 255)->nullable();
            $table->string('financial_background', 255)->nullable();
            $table->string('family_values', 255)->nullable();
            $table->string('preferred_body_type', 255)->nullable();
            $table->string('preferred_location', 255)->nullable();
            $table->string('preferred_country', 255)->nullable();
            $table->string('preferred_state', 255)->nullable();
            $table->string('preferred_city', 255)->nullable();
            $table->text('other_expectations')->nullable();
            $table->timestamp('created_at')->nullable()->useCurrent();
            $table->timestamp('updated_at')->nullable()->useCurrent()->useCurrentOnUpdate();
            $table->unsignedBigInteger('created_by_user_id')->nullable();
            $table->unsignedBigInteger('updated_by_user_id')->nullable();

            $table->index(['created_by_user_id'], 'preferences_created_by_user_id_index');
            $table->index(['updated_by_user_id'], 'preferences_updated_by_user_id_index');
            $table->unique(['user_id'], 'preferences_user_id_unique');

            $table->foreign('user_id', 'preferences_user_id_foreign')
                ->references('id')->on('users')
                ->onUpdate('restrict')->onDelete('cascade');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('preferences');
    }
};
