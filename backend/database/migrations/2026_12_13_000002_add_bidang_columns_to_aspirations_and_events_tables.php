<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('aspirations', function (Blueprint $table) {
            $table->string('assigned_bidang')->nullable()->after('handled_by');
        });

        Schema::table('events', function (Blueprint $table) {
            $table->string('organizer_bidang')->nullable()->after('category');
        });
    }

    public function down(): void
    {
        Schema::table('aspirations', function (Blueprint $table) {
            $table->dropColumn('assigned_bidang');
        });

        Schema::table('events', function (Blueprint $table) {
            $table->dropColumn('organizer_bidang');
        });
    }
};
