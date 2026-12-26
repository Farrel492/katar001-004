<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class PurgeAuditLogs extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'audit_logs:purge {--months=12 : Hapus log aktivitas yang lebih tua dari N bulan}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Hapus log aktivitas (audit_logs) yang lebih tua dari batas bulan tertentu secara bertahap';

    /**
     * Execute the console command.
     */
    public function handle(): int
    {
        $rawMonths = $this->option('months');
        if (! is_numeric($rawMonths) || (int) $rawMonths < 1) {
            $this->error('Opsi --months harus berupa bilangan bulat minimal 1.');

            return Command::FAILURE;
        }

        $months = (int) $rawMonths;
        $cutoff = now()->subMonths($months);
        $totalDeleted = 0;

        do {
            $ids = DB::table('audit_logs')
                ->where('created_at', '<', $cutoff)
                ->orderBy('id')
                ->limit(500)
                ->pluck('id');

            if ($ids->isEmpty()) {
                break;
            }

            $deleted = DB::table('audit_logs')->whereIn('id', $ids)->delete();
            $totalDeleted += $deleted;
        } while ($ids->count() === 500);

        $this->info("Berhasil membersihkan {$totalDeleted} log aktivitas yang lebih tua dari {$months} bulan.");

        return Command::SUCCESS;
    }
}
