<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $existing = array_diff(Schema::getTableListing(Schema::getCurrentSchemaListing(), false), ['migrations', 'sqlite_sequence']);
        $legacyHistory = Schema::hasTable('migrations')
            && DB::table('migrations')->where('migration', 'not like', '2026_12_28_%')->exists();
        if ($existing !== [] || $legacyHistory) {
            throw new RuntimeException('The consolidated baseline requires an empty database. Existing deployments must retain their original migration history.');
        }

        Schema::create('applications', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->string('app_code', 50);
            $table->string('app_name', 100);
            $table->text('description')->nullable();
            $table->string('current_version', 20)->nullable();
            $table->string('base_url', 255)->nullable();
            $table->string('api_key', 255)->nullable();
            $table->boolean('status')->default(1);
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();
            $table->unsignedBigInteger('created_by_user_id')->nullable();
            $table->unsignedBigInteger('updated_by_user_id')->nullable();

            $table->unique(['app_code'], 'applications_app_code_unique');
            $table->index(['created_by_user_id'], 'applications_created_by_user_id_index');
            $table->index(['updated_by_user_id'], 'applications_updated_by_user_id_index');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('applications');
    }
};
