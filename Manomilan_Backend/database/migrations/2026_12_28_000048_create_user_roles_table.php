<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('user_roles', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->unsignedBigInteger('user_id');
            $table->unsignedBigInteger('role_id');
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();

            $table->index(['role_id'], 'user_roles_role_id_foreign');
            $table->unique(['user_id', 'role_id'], 'user_roles_user_id_role_id_unique');

            $table->foreign('role_id', 'user_roles_role_id_foreign')
                ->references('id')->on('roles')
                ->onUpdate('restrict')->onDelete('cascade');
            $table->foreign('user_id', 'user_roles_user_id_foreign')
                ->references('id')->on('users')
                ->onUpdate('restrict')->onDelete('cascade');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('user_roles');
    }
};
