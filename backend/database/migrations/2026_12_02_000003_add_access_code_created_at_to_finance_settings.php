<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('finance_settings', function (Blueprint $table) {
            $table->timestamp('access_code_created_at')->nullable()->after('access_version');
        });

        DB::table('finance_settings')
            ->whereNull('access_code_created_at')
            ->update(['access_code_created_at' => now()]);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('finance_settings', function (Blueprint $table) {
            $table->dropColumn('access_code_created_at');
        });
    }
};
