<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('modules', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->unsignedBigInteger('application_id');
            $table->string('module_name', 100);
            $table->string('module_key', 120)->nullable();
            $table->string('route', 255)->nullable();
            $table->text('frontend_routes')->nullable();
            $table->string('icon', 100)->nullable();
            $table->unsignedInteger('sort_order')->default(0);
            $table->text('api_prefixes')->nullable();
            $table->text('description')->nullable();
            $table->boolean('status')->default(1);
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();
            $table->unsignedBigInteger('created_by_user_id')->nullable();
            $table->unsignedBigInteger('updated_by_user_id')->nullable();
            $table->string('platform', 4)->default('BOTH');
            $table->string('module_group', 80)->default('Other');
            $table->string('parent_key', 120)->nullable();
            $table->json('dependencies')->nullable();
            $table->json('available_permissions')->nullable();
            $table->timestamp('registry_synced_at')->nullable();
            $table->timestamp('deprecated_at')->nullable();

            $table->unique(['application_id', 'module_name'], 'modules_application_id_module_name_unique');
            $table->index(['created_by_user_id'], 'modules_created_by_user_id_index');
            $table->unique(['module_key'], 'modules_module_key_unique');
            $table->index(['parent_key'], 'modules_parent_key_index');
            $table->index(['platform'], 'modules_platform_index');
            $table->index(['updated_by_user_id'], 'modules_updated_by_user_id_index');

            $table->foreign('application_id', 'modules_application_id_foreign')
                ->references('id')->on('applications')
                ->onUpdate('cascade')->onDelete('cascade');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('modules');
    }
};
