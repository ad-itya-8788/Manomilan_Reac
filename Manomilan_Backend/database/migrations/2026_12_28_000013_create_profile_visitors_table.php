<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('profile_visitors', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->bigInteger('profile_id')->nullable();
            $table->bigInteger('visitor_id')->nullable();
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();
            $table->unsignedBigInteger('created_by_user_id')->nullable();
            $table->unsignedBigInteger('updated_by_user_id')->nullable();

            $table->index(['created_by_user_id'], 'profile_visitors_created_by_user_id_index');
            $table->index(['profile_id', 'visitor_id'], 'profile_visitors_profile_visitor_index');
            $table->index(['updated_by_user_id'], 'profile_visitors_updated_by_user_id_index');
            $table->index(['visitor_id', 'profile_id', 'updated_at'], 'profile_visitors_recent_cover_index');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('profile_visitors');
    }
};
