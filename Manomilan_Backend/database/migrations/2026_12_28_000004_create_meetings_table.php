<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('meetings', function (Blueprint $table): void {
            $table->bigIncrements('id');
            $table->unsignedBigInteger('candidate_id')->nullable();
            $table->string('place', 255)->nullable();
            $table->date('date');
            $table->time('time_slot');
            $table->string('spoke_to_matched_parents', 255)->nullable();
            $table->tinyInteger('spoke_to_candidate')->default(0)->comment('0 - no, 1 - yes ');
            $table->unsignedBigInteger('other_candidate_id')->nullable();
            $table->string('day', 255)->nullable();
            $table->tinyInteger('spoke_to_matched_profile')->default(0)->comment('0 - no, 1 - yes');
            $table->string('spoke_to_cand_parents', 255)->nullable();
            $table->string('remark', 255)->nullable();
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();
            $table->unsignedBigInteger('created_by_user_id')->nullable();
            $table->unsignedBigInteger('updated_by_user_id')->nullable();

            $table->index(['candidate_id', 'created_at'], 'meetings_candidate_created_index');
            $table->index(['candidate_id', 'date'], 'meetings_candidate_date_composite_index');
            $table->index(['created_at'], 'meetings_created_at_index');
            $table->index(['created_by_user_id'], 'meetings_created_by_user_id_index');
            $table->index(['other_candidate_id', 'created_at'], 'meetings_other_candidate_created_index');
            $table->index(['updated_by_user_id'], 'meetings_updated_by_user_id_index');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('meetings');
    }
};
