<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('module_permissions', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->unsignedBigInteger('role_id');
            $table->unsignedBigInteger('module_id');
            $table->boolean('can_view')->default(0);
            $table->boolean('can_create')->default(0);
            $table->boolean('can_edit')->default(0);
            $table->boolean('can_delete')->default(0);
            $table->boolean('can_import')->default(0);
            $table->boolean('can_export')->default(0);
            $table->boolean('can_approve')->default(0);
            $table->boolean('can_manage')->default(0);
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();
            $table->unsignedBigInteger('created_by_user_id')->nullable();
            $table->unsignedBigInteger('updated_by_user_id')->nullable();

            $table->index(['created_by_user_id'], 'module_permissions_created_by_user_id_index');
            $table->index(['module_id'], 'module_permissions_module_id_foreign');
            $table->unique(['role_id', 'module_id'], 'module_permissions_role_id_module_id_unique');
            $table->index(['updated_by_user_id'], 'module_permissions_updated_by_user_id_index');

            $table->foreign('module_id', 'module_permissions_module_id_foreign')
                ->references('id')->on('modules')
                ->onUpdate('restrict')->onDelete('cascade');
            $table->foreign('role_id', 'module_permissions_role_id_foreign')
                ->references('id')->on('roles')
                ->onUpdate('restrict')->onDelete('cascade');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('module_permissions');
    }
};
