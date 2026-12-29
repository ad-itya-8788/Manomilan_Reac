<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('mobile_revisions', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->unsignedBigInteger('actor_id')->nullable();
            $table->string('actor', 255);
            $table->json('settings');
            $table->timestamp('created_at')->useCurrent()->useCurrentOnUpdate();

        });

        DB::table('mobile_revisions')->insert([
            'actor' => 'Original defaults', 'settings' => '{}', 'created_at' => now(),
        ]);
    }

    public function down(): void
    {
        Schema::dropIfExists('mobile_revisions');
    }
};
