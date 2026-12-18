<?php

namespace Tests\Feature\Admin;

use App\Enums\UserRole;
use App\Models\FinanceCategory;
use App\Models\FinanceSetting;
use App\Models\FinanceTransaction;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use Tests\TestCase;

class FinanceEnhancementTest extends TestCase
{
    use RefreshDatabase;

    private array $headers = [
        'Accept' => 'application/json',
        'Origin' => 'http://localhost:5173',
    ];

    private function makeUser(string $username, UserRole $role = UserRole::ADMIN, ?string $bidang = null): User
    {
        return User::factory()->create([
            'username' => $username,
            'role' => $role,
            'bidang' => $bidang,
            'is_active' => true,
            'must_change_password' => false,
        ]);
    }

    private function makeXlsxUpload(array $sheets, string $filename = 'import.xlsx'): UploadedFile
    {
        $spreadsheet = new Spreadsheet();
        $first = true;

        foreach ($sheets as $title => $rows) {
            $sheet = $first ? $spreadsheet->getActiveSheet() : $spreadsheet->createSheet();
            $first = false;
            $sheet->setTitle((string) $title);

            foreach ($rows as $rIdx => $row) {
                foreach ($row as $cIdx => $val) {
                    $coord = chr(65 + $cIdx) . ($rIdx + 1);
                    if (is_int($val) || is_float($val)) {
                        $sheet->setCellValueExplicit($coord, $val, DataType::TYPE_NUMERIC);
                    } else {
                        $sheet->setCellValueExplicit($coord, (string) $val, DataType::TYPE_STRING);
                    }
                }
            }
        }

        $tmpPath = tempnam(sys_get_temp_dir(), 'xlsx_test_') . '.xlsx';
        $writer = new Xlsx($spreadsheet);
        $writer->save($tmpPath);
        $spreadsheet->disconnectWorksheets();

        return new UploadedFile(
            $tmpPath,
            $filename,
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            null,
            true
        );
    }

    public function test_export_range_xlsx_and_pdf_with_validation_and_permissions(): void
    {
        $bendahara = $this->makeUser('bendahara_exp', UserRole::PENGURUS, 'bendahara');
        $humas = $this->makeUser('humas_noexp', UserRole::PENGURUS, 'humas');

        FinanceSetting::create([
            'opening_balance' => 1000000,
            'opening_date' => '2026-01-01',
            'public_mode' => 'code',
            'access_version' => 1,
        ]);

        $catIn = FinanceCategory::create(['name' => 'Iuran', 'type' => 'income', 'sort_order' => 1]);
        $catOut = FinanceCategory::create(['name' => 'Operasional', 'type' => 'expense', 'sort_order' => 2]);

        // Transaksi sebelum rentang (Januari) -> menambah saldo awal periode Februari-April
        FinanceTransaction::create([
            'type' => 'income',
            'category_id' => $catIn->id,
            'transaction_date' => '2026-01-15',
            'amount' => 500000,
            'description' => 'Iuran Januari',
            'status' => 'published',
            'published_at' => now(),
            'created_by' => $bendahara->id,
        ]);

        // Transaksi Februari (published, dengan formula injection)
        FinanceTransaction::create([
            'type' => 'expense',
            'category_id' => $catOut->id,
            'transaction_date' => '2026-02-10',
            'amount' => 200000,
            'description' => '=1+1',
            'status' => 'published',
            'published_at' => now(),
            'created_by' => $bendahara->id,
        ]);

        // Transaksi Maret hanya draft (tidak boleh dibuat sheet maupun masuk angka)
        FinanceTransaction::create([
            'type' => 'income',
            'category_id' => $catIn->id,
            'transaction_date' => '2026-03-05',
            'amount' => 999999,
            'description' => 'Draft Maret',
            'status' => 'draft',
            'created_by' => $bendahara->id,
        ]);

        // Tanpa login -> 401
        $this->getJson('/api/admin/finance/export/range?from=2026-02&to=2026-04', $this->headers)->assertStatus(401);

        // Tanpa izin finance.view -> 403
        $this->actingAs($humas, 'sanctum');
        $this->getJson('/api/admin/finance/export/range?from=2026-02&to=2026-04', $this->headers)->assertStatus(403);

        $this->actingAs($bendahara, 'sanctum');

        // Validasi 422: from > to, > 36 bulan, format salah
        $this->getJson('/api/admin/finance/export/range?from=2026-05&to=2026-02', $this->headers)->assertStatus(422);
        $this->getJson('/api/admin/finance/export/range?from=2022-01&to=2026-01', $this->headers)->assertStatus(422);
        $this->getJson('/api/admin/finance/export/range?from=2026-01&to=2026-02&format=csv', $this->headers)->assertStatus(422);

        // Ekspor XLSX rentang
        $xlsxRes = $this->get('/api/admin/finance/export/range?from=2026-02&to=2026-04&format=xlsx', $this->headers);
        $xlsxRes->assertStatus(200);
        $xlsxRes->assertHeader('Cache-Control', 'no-store, private');
        $this->assertStringContainsString('kas-karang-taruna-2026-02_2026-04.xlsx', (string) $xlsxRes->headers->get('Content-Disposition'));

        $tmpXlsx = tempnam(sys_get_temp_dir(), 'range_') . '.xlsx';
        file_put_contents($tmpXlsx, $xlsxRes->getContent());
        $wb = IOFactory::load($tmpXlsx);

        // Ringkasan + Februari 2026 (Maret draft & April kosong tidak dibuat sheet)
        $this->assertSame(2, $wb->getSheetCount());
        $this->assertSame('Ringkasan', $wb->getSheet(0)->getTitle());
        $this->assertSame('Februari 2026', $wb->getSheet(1)->getTitle());

        // Saldo awal periode = 1.000.000 + 500.000 = 1.500.000
        $this->assertSame(1500000, (int) $wb->getSheet(0)->getCell('B4')->getValue());
        // Total akhir periode = 1.500.000 - 200.000 = 1.300.000
        $this->assertSame(1300000, (int) $wb->getSheet(0)->getCell('E7')->getValue());

        // Anti formula injection & tipe numerik di sheet Februari 2026
        $febSheet = $wb->getSheet(1);
        $this->assertSame(DataType::TYPE_STRING, $febSheet->getCell('B5')->getDataType());
        $this->assertSame('=1+1', $febSheet->getCell('B5')->getValue());
        $this->assertSame(DataType::TYPE_NUMERIC, $febSheet->getCell('E5')->getDataType());
        $this->assertSame(200000, (int) $febSheet->getCell('E5')->getValue());
        $wb->disconnectWorksheets();
        @unlink($tmpXlsx);

        // Ekspor PDF range, year, dan month
        foreach ([
            '/api/admin/finance/export/range?from=2026-02&to=2026-03&format=pdf',
            '/api/admin/finance/export/year?year=2026&format=pdf',
            '/api/admin/finance/export/month?month=2026-02&format=pdf',
        ] as $pdfUrl) {
            $pdfRes = $this->get($pdfUrl, $this->headers);
            $pdfRes->assertStatus(200);
            $pdfRes->assertHeader('Content-Type', 'application/pdf');
            $this->assertStringStartsWith('%PDF', $pdfRes->getContent());
        }
    }

    public function test_import_template_preview_errors_duplicates_and_commit_flow(): void
    {
        $usaha = $this->makeUser('usaha_imp', UserRole::PENGURUS, 'usaha');
        $bendahara = $this->makeUser('bendahara_imp', UserRole::PENGURUS, 'bendahara');
        $humas = $this->makeUser('humas_noimp', UserRole::PENGURUS, 'humas');

        $catIn = FinanceCategory::create(['name' => 'Iuran Warga', 'type' => 'income', 'sort_order' => 1]);
        $catOut = FinanceCategory::create(['name' => 'Operasional', 'type' => 'expense', 'sort_order' => 2]);

        FinanceTransaction::create([
            'type' => 'income',
            'category_id' => $catIn->id,
            'transaction_date' => '2026-01-05',
            'amount' => 150000,
            'description' => 'Sudah ada di DB',
            'status' => 'published',
            'published_at' => now(),
            'created_by' => $bendahara->id,
        ]);

        // Tanpa izin finance.draft -> 403
        $this->actingAs($humas, 'sanctum');
        $this->getJson('/api/admin/finance/import/template', $this->headers)->assertStatus(403);

        $this->actingAs($usaha, 'sanctum');

        // Unduh template
        $tplRes = $this->get('/api/admin/finance/import/template', $this->headers);
        $tplRes->assertStatus(200);
        $tmpTpl = tempnam(sys_get_temp_dir(), 'tpl_') . '.xlsx';
        file_put_contents($tmpTpl, $tplRes->getContent());
        $tplWb = IOFactory::load($tmpTpl);
        $this->assertSame(2, $tplWb->getSheetCount());
        $this->assertSame('Petunjuk', $tplWb->getSheet(1)->getTitle());
        $tplWb->disconnectWorksheets();
        @unlink($tmpTpl);

        // Tolak file bukan xlsx
        $badFile = UploadedFile::fake()->create('data.csv', 10, 'text/csv');
        $this->postJson('/api/admin/finance/import/preview', ['file' => $badFile], $this->headers)
            ->assertStatus(422);

        // Preview dengan kolom urutan berbeda, tanggal Indonesia, format Rp, error, dan duplikat
        $upload = $this->makeXlsxUpload([
            'Ringkasan' => [
                ['Ringkasan Kas'],
                ['Saldo Awal', 100000],
            ],
            'Data' => [
                ['Catatan awal'],
                ['Kategori', 'Pengeluaran', 'Tgl', 'Uraian', 'Pemasukan', 'Saldo'],
                ['iuran warga', '', '5 Januari 2026', 'Iuran Blok A', 'Rp 250.000', 250000], // ok
                ['operasional', 50000, '06/01/2026', 'Beli ATK', '', 200000], // ok
                ['iuran warga', '', '2026-01-05', 'Sudah ada di DB', 150000, 0], // duplicate DB
                ['iuran warga', '', '05-01-2026', 'Iuran Blok A', 250000, 0], // duplicate in file
                ['Kategori Gaib', '', '2026-01-07', 'Kategori tak ada', 10000, 0], // error kategori
                ['iuran warga', '', '2026-01-08', '=SUM(A1:A2)', 10000, 0], // error rumus
                ['iuran warga', '', '2026-01-09', 'Desimal', '100.5', 0], // error desimal
                ['iuran warga', '', 'tanggal-salah', 'Tanggal ngawur', 10000, 0], // error tanggal
                ['Total', '', '', '', 0, 0], // summary row dilewati
            ],
        ]);

        $previewRes = $this->postJson('/api/admin/finance/import/preview', ['file' => $upload], $this->headers);
        $previewRes->assertStatus(200);
        $summary = $previewRes->json('summary');

        $this->assertSame(8, $summary['total']);
        $this->assertSame(2, $summary['valid']);
        $this->assertSame(2, $summary['duplicate']);
        $this->assertSame(4, $summary['error']);

        $token = $previewRes->json('token');
        $this->assertNotEmpty($token);

        // Token milik user lain ditolak 403
        $this->actingAs($bendahara, 'sanctum');
        $this->postJson('/api/admin/finance/import/commit', ['token' => $token], $this->headers)
            ->assertStatus(403);

        // Commit oleh pemilik token -> hanya 2 draft dibuat
        $this->actingAs($usaha, 'sanctum');
        $commitRes = $this->postJson('/api/admin/finance/import/commit', ['token' => $token], $this->headers);
        $commitRes->assertStatus(200)
            ->assertJson([
                'created' => 2,
                'skipped' => 6,
            ]);

        $this->assertSame(2, FinanceTransaction::where('status', 'draft')->count());
        $this->assertDatabaseHas('finance_transactions', [
            'description' => 'Iuran Blok A',
            'amount' => 250000,
            'status' => 'draft',
            'type' => 'income',
        ]);
        $this->assertDatabaseHas('finance_transactions', [
            'description' => 'Beli ATK',
            'amount' => 50000,
            'status' => 'draft',
            'type' => 'expense',
        ]);

        // Audit tercatat
        $this->assertDatabaseHas('audit_logs', [
            'action' => 'finance_imported',
            'user_id' => $usaha->id,
        ]);

        // Token dipakai ulang ditolak 422
        $this->postJson('/api/admin/finance/import/commit', ['token' => $token], $this->headers)
            ->assertStatus(422);
    }

    public function test_custom_public_access_code_validation_normalization_and_version_invalidation(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-12-13 12:00:00', 'Asia/Jakarta'));

        $bendahara = $this->makeUser('bendahara_code', UserRole::PENGURUS, 'bendahara');
        $usaha = $this->makeUser('usaha_nocode', UserRole::PENGURUS, 'usaha');

        $settings = FinanceSetting::getSettings();
        $oldCode = $settings->getPlainAccessCode();
        $oldVersion = (int) $settings->access_version;

        // Unlock dengan kode lama
        $oldUnlock = $this->postJson('/api/public/finance/unlock', ['code' => $oldCode], $this->headers);
        $oldUnlock->assertStatus(200);
        $oldCookie = $oldUnlock->getCookie('katar_finance_access', false)->getValue();

        // Tanpa finance.settings -> 403
        $this->actingAs($usaha, 'sanctum');
        $this->putJson('/api/admin/finance/public-access/code', ['code' => 'Katar-2026'], $this->headers)
            ->assertStatus(403);

        $this->actingAs($bendahara, 'sanctum');

        // Kode terlarang / umum / karakter berulang ditolak 422
        foreach (['123456', 'katar123', '111111', 'password', 'aaaaaa'] as $weak) {
            $this->putJson('/api/admin/finance/public-access/code', ['code' => $weak], $this->headers)
                ->assertStatus(422);
        }

        // Kode kustom valid berhasil disimpan
        $res = $this->putJson('/api/admin/finance/public-access/code', ['code' => 'Warga-RT01-2026'], $this->headers);
        $res->assertStatus(200)
            ->assertJson([
                'access_version' => $oldVersion + 1,
                'strength' => 'strong',
            ]);

        // Cookie lama otomatis tidak berlaku karena access_version naik
        $this->withUnencryptedCookie('katar_finance_access', $oldCookie)
            ->getJson('/api/public/finance/summary', $this->headers)
            ->assertStatus(403);

        // Unlock dengan kode kustom (variasi huruf kecil & tanda hubung berbeda) berhasil
        $newUnlock = $this->postJson('/api/public/finance/unlock', ['code' => 'warga-rt012026'], $this->headers);
        $newUnlock->assertStatus(200)->assertJson(['unlocked' => true]);

        // Kode tidak bocor di audit_logs
        $audit = DB::table('audit_logs')->where('action', 'finance_access_code_changed')->latest('id')->first();
        $this->assertNotNull($audit);
        $this->assertStringNotContainsString('WARGART012026', strtoupper((string) $audit->metadata));

        Carbon::setTestNow();
    }
}
