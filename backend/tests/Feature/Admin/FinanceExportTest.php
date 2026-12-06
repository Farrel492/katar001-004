<?php

namespace Tests\Feature\Admin;

use App\Enums\UserRole;
use App\Models\FinanceCategory;
use App\Models\FinanceSetting;
use App\Models\FinanceTransaction;
use App\Models\User;
use Database\Seeders\FinanceSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use Tests\TestCase;

class FinanceExportTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private User $superadmin;

    private FinanceCategory $catIncome;

    private FinanceCategory $catExpense;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(FinanceSeeder::class);

        $this->admin = User::factory()->create([
            'username' => 'admin_exp_' . uniqid(),
            'role' => UserRole::ADMIN->value,
            'is_active' => true,
            'must_change_password' => false,
        ]);

        $this->superadmin = User::factory()->create([
            'username' => 'super_exp_' . uniqid(),
            'role' => UserRole::SUPERADMIN->value,
            'is_active' => true,
            'must_change_password' => false,
        ]);

        $this->catIncome = FinanceCategory::where('type', 'income')->firstOrFail();
        $this->catExpense = FinanceCategory::where('type', 'expense')->firstOrFail();
    }

    private function loadSpreadsheetFromBytes(string $bytes): Spreadsheet
    {
        $tmpFile = tempnam(sys_get_temp_dir(), 'xlsx_test_') . '.xlsx';
        file_put_contents($tmpFile, $bytes);
        try {
            return IOFactory::load($tmpFile);
        } finally {
            @unlink($tmpFile);
        }
    }

    public function test_excel_export_requires_auth_and_works_regardless_of_public_mode(): void
    {
        FinanceSetting::getSettings()->update(['public_mode' => 'hidden']);

        // Tanpa login -> 401
        $this->getJson('/api/admin/finance/export/year?year=2026')->assertStatus(401);
        $this->getJson('/api/admin/finance/export/month?month=2026-08')->assertStatus(401);

        // Admin & Superadmin tetap bisa unduh walau public_mode = hidden
        $resAdmin = $this->actingAs($this->admin)
            ->get('/api/admin/finance/export/year?year=2026');
        $resAdmin->assertStatus(200);
        $this->assertStringContainsString(
            'kas-karang-taruna-2026.xlsx',
            (string) $resAdmin->headers->get('Content-Disposition'),
        );
        $this->assertStringContainsString('no-store', (string) $resAdmin->headers->get('Cache-Control'));
        $this->assertStringContainsString('private', (string) $resAdmin->headers->get('Cache-Control'));

        $resSuper = $this->actingAs($this->superadmin)
            ->get('/api/admin/finance/export/month?month=2026-08');
        $resSuper->assertStatus(200);
        $this->assertStringContainsString(
            'kas-karang-taruna-2026-08.xlsx',
            (string) $resSuper->headers->get('Content-Disposition'),
        );
    }

    public function test_excel_export_validates_year_and_month_parameters(): void
    {
        $this->actingAs($this->admin)
            ->getJson('/api/admin/finance/export/year?year=1999')
            ->assertStatus(422)
            ->assertJsonValidationErrors(['year']);

        $this->actingAs($this->admin)
            ->getJson('/api/admin/finance/export/year?year=2101')
            ->assertStatus(422)
            ->assertJsonValidationErrors(['year']);

        $this->actingAs($this->admin)
            ->getJson('/api/admin/finance/export/year')
            ->assertStatus(422)
            ->assertJsonValidationErrors(['year']);

        $this->actingAs($this->admin)
            ->getJson('/api/admin/finance/export/month?month=2026-13')
            ->assertStatus(422)
            ->assertJsonValidationErrors(['month']);

        $this->actingAs($this->admin)
            ->getJson('/api/admin/finance/export/month?month=2026')
            ->assertStatus(422)
            ->assertJsonValidationErrors(['month']);

        $this->actingAs($this->admin)
            ->getJson('/api/admin/finance/export/month')
            ->assertStatus(422)
            ->assertJsonValidationErrors(['month']);
    }

    public function test_yearly_and_monthly_xlsx_structure_numeric_cells_running_balance_and_formula_safety(): void
    {
        FinanceSetting::getSettings()->update([
            'opening_balance' => 1000000,
            'opening_date' => '2026-01-01',
            'public_mode' => 'code',
        ]);

        // Januari: Pemasukan 500.000
        FinanceTransaction::create([
            'type' => 'income',
            'category_id' => $this->catIncome->id,
            'amount' => 500000,
            'transaction_date' => '2026-01-10',
            'description' => 'Iuran Warga Januari',
            'counterparty' => 'Warga Rahasia Pribadi',
            'proof_path' => 'finance_proofs/secret_nota.webp',
            'status' => 'published',
            'published_at' => now(),
        ]);

        // Agustus: Pengeluaran 200.000 dengan teks berbahaya "=1+1" dan "@SUM"
        FinanceTransaction::create([
            'type' => 'expense',
            'category_id' => $this->catExpense->id,
            'amount' => 200000,
            'transaction_date' => '2026-08-15',
            'description' => '=1+1',
            'counterparty' => 'Toko Pribadi',
            'proof_path' => 'finance_proofs/agustus.webp',
            'status' => 'published',
            'published_at' => now(),
        ]);

        // September: DRAFT (tidak boleh muncul, sehingga bulan terakhir berdata tetap Agustus)
        FinanceTransaction::create([
            'type' => 'income',
            'category_id' => $this->catIncome->id,
            'amount' => 999999,
            'transaction_date' => '2026-09-05',
            'description' => 'Transaksi Draft September',
            'status' => 'draft',
        ]);

        // 1. Uji Ekspor Tahun 2026
        $yearRes = $this->actingAs($this->admin)
            ->get('/api/admin/finance/export/year?year=2026');
        $yearRes->assertStatus(200);

        $yearWorkbook = $this->loadSpreadsheetFromBytes((string) $yearRes->getContent());

        // 1 sheet Ringkasan + 8 sheet bulan (Januari s.d. Agustus); September draft tidak ikut
        $this->assertSame(9, $yearWorkbook->getSheetCount());
        $this->assertSame('Ringkasan', $yearWorkbook->getSheet(0)->getTitle());
        $this->assertSame('Januari', $yearWorkbook->getSheet(1)->getTitle());
        $this->assertSame('Agustus', $yearWorkbook->getSheet(8)->getTitle());

        // Cek isi Ringkasan
        $summarySheet = $yearWorkbook->getSheetByName('Ringkasan');
        $this->assertNotNull($summarySheet);
        // Baris Januari (row 4): saldo awal 1.000.000, masuk 500.000, keluar 0, akhir 1.500.000
        $this->assertSame(1000000, $summarySheet->getCell('B4')->getValue());
        $this->assertSame(DataType::TYPE_NUMERIC, $summarySheet->getCell('B4')->getDataType());
        $this->assertSame(500000, $summarySheet->getCell('C4')->getValue());
        $this->assertSame(1500000, $summarySheet->getCell('E4')->getValue());

        // Baris Total (row 12 = 4 + 8): awal 1.000.000, masuk 500.000, keluar 200.000, akhir 1.300.000
        $this->assertSame(500000, $summarySheet->getCell('C12')->getValue());
        $this->assertSame(200000, $summarySheet->getCell('D12')->getValue());
        $this->assertSame(1300000, $summarySheet->getCell('E12')->getValue());

        // Cek sheet Agustus: saldo awal bulan 1.500.000, row 5 teks "=1+1" tetap STRING eksplisit
        $augSheet = $yearWorkbook->getSheetByName('Agustus');
        $this->assertNotNull($augSheet);
        $this->assertSame('Kas Karang Taruna RT 001 RW 004 — Agustus 2026', $augSheet->getCell('A1')->getValue());
        $this->assertSame(1500000, $augSheet->getCell('F2')->getValue());

        $formulaCell = $augSheet->getCell('B5');
        $this->assertSame(DataType::TYPE_STRING, $formulaCell->getDataType());
        $this->assertSame('=1+1', $formulaCell->getValue());

        // Pengeluaran & saldo berjalan bertipe numerik
        $this->assertSame(DataType::TYPE_NUMERIC, $augSheet->getCell('E5')->getDataType());
        $this->assertSame(200000, $augSheet->getCell('E5')->getValue());
        $this->assertSame(DataType::TYPE_NUMERIC, $augSheet->getCell('F5')->getDataType());
        $this->assertSame(1300000, $augSheet->getCell('F5')->getValue());
        $this->assertSame(DataType::TYPE_NUMERIC, $augSheet->getCell('A5')->getDataType());

        // Pastikan tidak ada draft atau path nota / counterparty pribadi yang bocor
        $augCsvDump = json_encode($augSheet->toArray());
        $this->assertStringNotContainsString('Transaksi Draft September', (string) $augCsvDump);
        $this->assertStringNotContainsString('secret_nota.webp', (string) $augCsvDump);
        $this->assertStringNotContainsString('Toko Pribadi', (string) $augCsvDump);

        // 2. Uji Ekspor Bulan 2026-08 (1 sheet)
        $monthRes = $this->actingAs($this->superadmin)
            ->get('/api/admin/finance/export/month?month=2026-08');
        $monthRes->assertStatus(200);

        $monthWorkbook = $this->loadSpreadsheetFromBytes((string) $monthRes->getContent());
        $this->assertSame(1, $monthWorkbook->getSheetCount());
        $monthOnlySheet = $monthWorkbook->getSheet(0);
        $this->assertSame(1500000, $monthOnlySheet->getCell('F2')->getValue());
        $this->assertSame(1300000, $monthOnlySheet->getCell('F5')->getValue());

        // Audit finance_exported tercatat
        $this->assertDatabaseHas('audit_logs', ['action' => 'finance_exported']);
    }
}
