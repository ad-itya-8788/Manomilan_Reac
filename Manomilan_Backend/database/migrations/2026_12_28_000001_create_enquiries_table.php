<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('enquiries', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->string('profilePhoto', 255)->nullable();
            $table->string('melavaNo', 255);
            $table->string('name', 255);
            $table->string('address', 255);
            $table->string('city', 255);
            $table->string('taluka', 255);
            $table->string('dist', 255);
            $table->string('contactPersonName1', 255);
            $table->string('contactPersonMobile1', 255);
            $table->string('contactPersonName2', 255)->nullable();
            $table->string('contactPersonMobile2', 255)->nullable();
            $table->string('contactPersonName3', 255)->nullable();
            $table->string('contactPersonMobile3', 255)->nullable();
            $table->string('email', 255)->nullable();
            $table->string('education', 255)->nullable();
            $table->string('gender', 255)->nullable();
            $table->date('DOB')->nullable();
            $table->time('time')->nullable();
            $table->string('place', 255)->nullable();
            $table->string('height', 255)->nullable();
            $table->string('potJat', 255)->nullable();
            $table->string('parentName', 255)->nullable();
            $table->string('job', 255)->nullable();
            $table->decimal('monthlyIncome', 10, 2)->nullable();
            $table->text('expectation')->nullable();
            $table->string('extraInformation', 255)->nullable();
            $table->string('location', 255)->nullable();
            $table->string('mobileNo', 15)->nullable();
            $table->enum('status', ['pending', 'approved', 'rejected'])->default('pending');
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();
            $table->string('updated_by', 255)->nullable();
            $table->unsignedBigInteger('created_by_user_id')->nullable();
            $table->unsignedBigInteger('updated_by_user_id')->nullable();

            $table->index(['created_at'], 'enquiries_created_at_index');
            $table->index(['created_by_user_id'], 'enquiries_created_by_user_id_index');
            $table->index(['updated_by_user_id'], 'enquiries_updated_by_user_id_index');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('enquiries');
    }
};
