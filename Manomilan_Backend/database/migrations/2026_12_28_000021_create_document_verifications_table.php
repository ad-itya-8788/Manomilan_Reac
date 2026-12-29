<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('document_verifications', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->unsignedBigInteger('profile_id');
            $table->enum('identificationProof_status', ['pending', 'verified', 'rejected', 'not_eligible'])->default('pending');
            $table->text('identificationProof_remarks')->nullable();
            $table->enum('birthDateProof_status', ['pending', 'verified', 'rejected', 'not_eligible'])->default('pending');
            $table->text('birthDateProof_remarks')->nullable();
            $table->enum('addressProof_status', ['pending', 'verified', 'rejected', 'not_eligible'])->default('pending');
            $table->text('addressProof_remarks')->nullable();
            $table->enum('educationProof_status', ['pending', 'verified', 'rejected', 'not_eligible'])->default('pending');
            $table->text('educationProof_remarks')->nullable();
            $table->enum('professionProof_status', ['pending', 'verified', 'rejected', 'not_eligible'])->default('pending');
            $table->text('professionProof_remarks')->nullable();
            $table->enum('incomeProof_status', ['pending', 'verified', 'rejected', 'not_eligible'])->default('pending');
            $table->text('incomeProof_remarks')->nullable();
            $table->enum('casteCertificate_status', ['pending', 'verified', 'rejected', 'not_eligible'])->default('pending');
            $table->text('casteCertificate_remarks')->nullable();
            $table->enum('medicalFitnessCertificate_status', ['pending', 'verified', 'rejected', 'not_eligible'])->default('pending');
            $table->text('medicalFitnessCertificate_remarks')->nullable();
            $table->enum('selfieVerification_status', ['pending', 'verified', 'rejected', 'not_eligible'])->default('pending');
            $table->text('selfieVerification_remarks')->nullable();
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();
            $table->unsignedBigInteger('created_by_user_id')->nullable();
            $table->unsignedBigInteger('updated_by_user_id')->nullable();

            $table->index(['created_by_user_id'], 'document_verifications_created_by_user_id_index');
            $table->unique(['profile_id'], 'document_verifications_profile_id_unique');
            $table->index(['updated_by_user_id'], 'document_verifications_updated_by_user_id_index');

            $table->foreign('profile_id', 'document_verifications_profile_id_foreign')
                ->references('id')->on('profiles')
                ->onUpdate('restrict')->onDelete('cascade');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('document_verifications');
    }
};
