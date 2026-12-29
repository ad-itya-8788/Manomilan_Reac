<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('roles', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->string('name', 255);
            $table->string('user_type', 255);
            $table->boolean('is_active')->default(1);
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();
            $table->unsignedBigInteger('created_by_user_id')->nullable();
            $table->unsignedBigInteger('updated_by_user_id')->nullable();
            $table->boolean('candidate_portal')->default(0);
            $table->text('description')->nullable();

            $table->index(['created_by_user_id'], 'roles_created_by_user_id_index');
            $table->unique(['name'], 'roles_name_unique');
            $table->index(['updated_by_user_id'], 'roles_updated_by_user_id_index');
            $table->unique(['user_type'], 'roles_user_type_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('roles');
    }
};
