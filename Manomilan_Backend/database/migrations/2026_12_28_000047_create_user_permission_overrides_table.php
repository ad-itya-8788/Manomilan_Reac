<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('user_permission_overrides', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->unsignedBigInteger('user_id');
            $table->unsignedBigInteger('module_id');
            $table->string('action', 40);
            $table->string('platform', 4)->default('BOTH');
            $table->string('effect', 5);
            $table->unsignedBigInteger('assigned_by')->nullable();
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();

            $table->unique(['user_id', 'module_id', 'action', 'platform'], 'user_access_override_unique');
            $table->index(['assigned_by'], 'user_permission_overrides_assigned_by_foreign');
            $table->index(['module_id'], 'user_permission_overrides_module_id_foreign');

            $table->foreign('assigned_by', 'user_permission_overrides_assigned_by_foreign')
                ->references('id')->on('users')
                ->onUpdate('restrict')->onDelete('set null');
            $table->foreign('module_id', 'user_permission_overrides_module_id_foreign')
                ->references('id')->on('modules')
                ->onUpdate('restrict')->onDelete('cascade');
            $table->foreign('user_id', 'user_permission_overrides_user_id_foreign')
                ->references('id')->on('users')
                ->onUpdate('restrict')->onDelete('cascade');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('user_permission_overrides');
    }
};
