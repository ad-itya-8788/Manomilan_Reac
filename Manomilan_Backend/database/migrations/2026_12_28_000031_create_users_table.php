<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('users', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->unsignedBigInteger('profile_id')->nullable();
            $table->string('name', 255);
            $table->string('email', 255);
            $table->timestamp('email_verified_at')->nullable();
            $table->string('username', 255);
            $table->string('password', 255);
            $table->enum('status', ['active', 'inactive'])->default('active');
            $table->boolean('is_password_changed')->default(0);
            $table->string('user_type', 255)->nullable();
            $table->unsignedBigInteger('role_id')->nullable();
            $table->string('remember_token', 100)->nullable();
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();
            $table->date('birth_date')->nullable();
            $table->string('gender', 20)->nullable();
            $table->unsignedBigInteger('created_by_user_id')->nullable();
            $table->unsignedBigInteger('updated_by_user_id')->nullable();
            $table->boolean('web_access')->default(1);
            $table->boolean('app_access')->default(1);
            $table->timestamp('blocked_at')->nullable();
            $table->timestamp('last_login_at')->nullable();
            $table->timestamp('tokens_revoked_at')->nullable();
            $table->unsignedBigInteger('access_version')->default(1);

            $table->index(['blocked_at'], 'users_blocked_at_index');
            $table->index(['created_at'], 'users_created_at_index');
            $table->index(['created_by_user_id'], 'users_created_by_user_id_index');
            $table->unique(['email'], 'users_email_unique');
            $table->index(['profile_id'], 'users_profile_id_index');
            $table->index(['role_id'], 'users_role_id_index');
            $table->index(['updated_by_user_id'], 'users_updated_by_user_id_index');
            $table->unique(['username'], 'users_username_unique');
            $table->index(['status', 'blocked_at'], 'users_status_blocked_index');

            $table->foreign('role_id', 'users_role_id_foreign')
                ->references('id')->on('roles')
                ->onUpdate('restrict')->onDelete('set null');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('users');
    }
};
