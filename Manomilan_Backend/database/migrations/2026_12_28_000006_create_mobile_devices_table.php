<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('mobile_devices', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->unsignedBigInteger('user_id');
            $table->string('token', 255);
            $table->timestamp('updated_at')->useCurrent()->useCurrentOnUpdate();

            $table->unique(['token'], 'mobile_devices_token_unique');
            $table->index(['updated_at'], 'mobile_devices_updated_at_index');
            $table->index(['user_id', 'updated_at'], 'mobile_devices_user_updated_index');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('mobile_devices');
    }
};
