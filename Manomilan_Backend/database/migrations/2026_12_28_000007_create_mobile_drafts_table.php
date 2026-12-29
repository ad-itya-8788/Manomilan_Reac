<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('mobile_drafts', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->unsignedBigInteger('actor_id');
            $table->string('actor', 255);
            $table->unsignedBigInteger('version');
            $table->longText('settings');
            $table->string('status', 255);
            $table->timestamp('publish_at')->nullable();
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();

            $table->index(['actor_id'], 'mobile_drafts_actor_id_index');
            $table->index(['status', 'publish_at'], 'mobile_drafts_status_publish_at_index');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('mobile_drafts');
    }
};
