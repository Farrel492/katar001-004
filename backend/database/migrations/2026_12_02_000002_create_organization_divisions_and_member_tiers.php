<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('organization_divisions', function (Blueprint $table) {
            $table->id();
            $table->string('name', 100)->unique();
            $table->string('icon_key', 32)->nullable();
            $table->integer('sort_order')->default(0);
            $table->timestamps();
        });

        Schema::table('organization_members', function (Blueprint $table) {
            $table->string('tier', 20)->default('anggota')->after('position');
            $table->foreignId('division_id')
                ->nullable()
                ->after('tier')
                ->constrained('organization_divisions')
                ->nullOnDelete();

            $table->index(['tier', 'sort_order']);
            $table->index(['division_id', 'sort_order']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('organization_members', function (Blueprint $table) {
            $table->dropIndex(['tier', 'sort_order']);
            $table->dropIndex(['division_id', 'sort_order']);
            $table->dropConstrainedForeignId('division_id');
            $table->dropColumn('tier');
        });

        Schema::dropIfExists('organization_divisions');
    }
};
