<?php

use App\Models\FinanceSetting;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Crypt;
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
            $table->string('public_mode', 20)->default('code')->after('opening_date');
            $table->text('access_code')->nullable()->after('public_mode');
            $table->unsignedInteger('access_version')->default(1)->after('access_code');
        });

        // Inisialisasi kode acak terenkripsi untuk baris pengaturan yang sudah ada
        $rows = DB::table('finance_settings')->select('id', 'access_code')->get();
        foreach ($rows as $row) {
            if (empty($row->access_code)) {
                DB::table('finance_settings')
                    ->where('id', $row->id)
                    ->update([
                        'public_mode' => 'code',
                        'access_code' => Crypt::encryptString(FinanceSetting::generateAccessCode()),
                        'access_version' => 1,
                    ]);
            }
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('finance_settings', function (Blueprint $table) {
            $table->dropColumn(['public_mode', 'access_code', 'access_version']);
        });
    }
};
