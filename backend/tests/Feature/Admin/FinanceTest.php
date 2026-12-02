<?php

namespace Tests\Feature\Admin;

use App\Enums\UserRole;
use App\Models\FinanceCategory;
use App\Models\FinanceSetting;
use App\Models\FinanceTransaction;
use App\Models\User;
use Database\Seeders\FinanceSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class FinanceTest extends TestCase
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
            'username' => 'admin_' . uniqid(),
            'role' => UserRole::ADMIN->value,
            'is_active' => true,
            'must_change_password' => false,
        ]);

        $this->superadmin = User::factory()->create([
            'username' => 'superadmin_' . uniqid(),
            'role' => UserRole::SUPERADMIN->value,
            'is_active' => true,
            'must_change_password' => false,
        ]);

        $this->catIncome = FinanceCategory::where('type', 'income')->first();
        $this->catExpense = FinanceCategory::where('type', 'expense')->first();
    }

    /** 1. Saldo benar (integer) dihitung dari opening + published income - published expense. */
    public function test_balance_calculation_exact_integer(): void
    {
        FinanceSetting::getSettings()->update([
            'opening_balance' => 500000,
            'public_mode' => 'open',
        ]);

        // Income published: 1.000.000
        FinanceTransaction::create([
            'type' => 'income',
            'category_id' => $this->catIncome->id,
            'amount' => 1000000,
            'transaction_date' => now()->toDateString(),
            'description' => 'Iuran Warga Periode 1',
            'status' => 'published',
            'published_at' => now(),
        ]);

        // Expense published: 300.000
        FinanceTransaction::create([
            'type' => 'expense',
            'category_id' => $this->catExpense->id,
            'amount' => 300000,
            'transaction_date' => now()->toDateString(),
            'description' => 'Beli Perlengkapan Rapat',
            'status' => 'published',
            'published_at' => now(),
        ]);

        // Draft: 2.000.000 (tidak boleh masuk hitungan saldo)
        FinanceTransaction::create([
            'type' => 'income',
            'category_id' => $this->catIncome->id,
            'amount' => 2000000,
            'transaction_date' => now()->toDateString(),
            'description' => 'Draft Belum Disetujui',
            'status' => 'draft',
        ]);

        // Saldo = 500.000 + 1.000.000 - 300.000 = 1.200.000
        $this->assertEquals(1200000, FinanceTransaction::calculateCurrentBalance());

        $response = $this->getJson('/api/public/finance/summary');
        $response->assertStatus(200)
            ->assertJson([
                'balance' => 1200000,
                'total_income_year' => 1000000,
                'total_expense_year' => 300000,
                'net_year' => 700000,
            ]);
    }

    /** 2. Draft tidak muncul di publik / summary. */
    public function test_draft_does_not_appear_in_public(): void
    {
        FinanceSetting::getSettings()->update(['public_mode' => 'open']);

        $draft = FinanceTransaction::create([
            'type' => 'income',
            'category_id' => $this->catIncome->id,
            'amount' => 750000,
            'transaction_date' => now()->toDateString(),
            'description' => 'Pemasukan Rahasia Draft',
            'status' => 'draft',
        ]);

        $pubTxResponse = $this->getJson('/api/public/finance/transactions');
        $pubTxResponse->assertStatus(200);
        $data = $pubTxResponse->json('data');
        $this->assertCount(0, $data);

        // Kategori publik dapat diakses tanpa login
        $catResponse = $this->getJson('/api/public/finance/categories');
        $catResponse->assertStatus(200)
            ->assertJsonStructure([['id', 'name', 'type']]);
    }

    /** 3. Transaksi dapat ditarik kembali (unpublish), diubah langsung, dan dihapus (soft-delete). */
    public function test_transaction_can_be_unpublished_updated_and_deleted(): void
    {
        $tx = FinanceTransaction::create([
            'type' => 'income',
            'category_id' => $this->catIncome->id,
            'amount' => 100000,
            'transaction_date' => now()->toDateString(),
            'description' => 'Transaksi Terbit',
            'status' => 'published',
            'published_at' => now(),
        ]);

        // Update langsung pada record transaksi yang sama
        $this->actingAs($this->admin)
            ->patchJson("/api/admin/finance/transactions/{$tx->id}", [
                'amount' => 200000,
                'description' => 'Transaksi Terbit Diperbarui',
            ])
            ->assertOk()
            ->assertJson([
                'amount' => 200000,
                'description' => 'Transaksi Terbit Diperbarui',
            ]);

        // Tarik kembali ke draf (unpublish)
        $this->actingAs($this->admin)
            ->postJson("/api/admin/finance/transactions/{$tx->id}/unpublish")
            ->assertOk()
            ->assertJson([
                'status' => 'draft',
                'published_at' => null,
            ]);

        // Hapus (soft-delete)
        $this->actingAs($this->admin)
            ->deleteJson("/api/admin/finance/transactions/{$tx->id}")
            ->assertOk()
            ->assertJson(['message' => 'Transaksi berhasil dihapus.']);

        $this->assertSoftDeleted('finance_transactions', ['id' => $tx->id]);
    }

    /** 4. Koreksi membuat entri pembalik + pengganti atomik & saldo tepat. */
    public function test_correction_creates_reversing_and_replacement_atomically(): void
    {
        FinanceSetting::getSettings()->update(['opening_balance' => 0]);

        // Transaksi awal salah: Pemasukan 500.000 (seharusnya 350.000)
        $tx = FinanceTransaction::create([
            'type' => 'income',
            'category_id' => $this->catIncome->id,
            'amount' => 500000,
            'transaction_date' => '2026-05-10',
            'description' => 'Iuran Warga RT Awal',
            'status' => 'published',
            'published_at' => now(),
        ]);

        $this->assertEquals(500000, FinanceTransaction::calculateCurrentBalance());

        $response = $this->actingAs($this->admin)
            ->postJson("/api/admin/finance/transactions/{$tx->id}/correct", [
                'correction_reason' => 'Salah input nominal slip bank',
                'replacement' => [
                    'type' => 'income',
                    'category_id' => $this->catIncome->id,
                    'amount' => 350000,
                    'transaction_date' => '2026-05-10',
                    'description' => 'Iuran Warga RT Revisi',
                ],
            ]);

        $response->assertStatus(201)
            ->assertJsonStructure(['message', 'reversing_transaction', 'replacement_transaction']);

        // Cek entri pembalik di DB: type = expense (karena aslinya income), amount = 500.000, published
        $this->assertDatabaseHas('finance_transactions', [
            'corrects_id' => $tx->id,
            'type' => 'expense',
            'amount' => 500000,
            'status' => 'published',
            'correction_reason' => 'Salah input nominal slip bank',
        ]);

        // Cek entri pengganti di DB: type = income, amount = 350.000, published
        $this->assertDatabaseHas('finance_transactions', [
            'corrects_id' => $tx->id,
            'type' => 'income',
            'amount' => 350000,
            'status' => 'published',
            'description' => 'Iuran Warga RT Revisi',
        ]);

        // Saldo sekarang = 500.000 - 500.000 (pembalik) + 350.000 (pengganti) = 350.000
        $this->assertEquals(350000, FinanceTransaction::calculateCurrentBalance());
    }

    /** 5. Koreksi ganda ditolak & koreksi atas pembalik ditolak (422). */
    public function test_duplicate_correction_and_correcting_reversal_entry_rejected(): void
    {
        $tx = FinanceTransaction::create([
            'type' => 'expense',
            'category_id' => $this->catExpense->id,
            'amount' => 200000,
            'transaction_date' => now()->toDateString(),
            'description' => 'Biaya Konsumsi',
            'status' => 'published',
            'published_at' => now(),
        ]);

        // Koreksi pertama kali -> sukses
        $this->actingAs($this->admin)
            ->postJson("/api/admin/finance/transactions/{$tx->id}/correct", [
                'correction_reason' => 'Koreksi pertama',
            ])
            ->assertStatus(201);

        // Koreksi kedua kali pada transaksi yang sama -> tolak 422
        $this->actingAs($this->admin)
            ->postJson("/api/admin/finance/transactions/{$tx->id}/correct", [
                'correction_reason' => 'Koreksi kedua kali tidak diizinkan',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['corrects_id']);

        // Ambil entri pembalik yang baru dibuat
        $reversal = FinanceTransaction::where('corrects_id', $tx->id)->first();
        $this->assertNotNull($reversal);

        // Coba koreksi entri pembalik -> tolak 422
        $this->actingAs($this->admin)
            ->postJson("/api/admin/finance/transactions/{$reversal->id}/correct", [
                'correction_reason' => 'Mencoba koreksi pembalik',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['corrects_id']);
    }

    /** 6. Alasan koreksi wajib diisi. */
    public function test_correction_reason_is_required(): void
    {
        $tx = FinanceTransaction::create([
            'type' => 'expense',
            'category_id' => $this->catExpense->id,
            'amount' => 150000,
            'transaction_date' => now()->toDateString(),
            'description' => 'Biaya Spanduk',
            'status' => 'published',
            'published_at' => now(),
        ]);

        $this->actingAs($this->admin)
            ->postJson("/api/admin/finance/transactions/{$tx->id}/correct", [
                'correction_reason' => '',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['correction_reason']);
    }

    /** 7. Nominal 0, negatif, desimal, atau berlebih (> 1 milyar) ditolak. */
    public function test_invalid_amounts_are_rejected(): void
    {
        // 0 rupiah
        $this->actingAs($this->admin)->postJson('/api/admin/finance/transactions', [
            'type' => 'income',
            'category_id' => $this->catIncome->id,
            'amount' => 0,
            'transaction_date' => now()->toDateString(),
            'description' => 'Test 0',
        ])->assertStatus(422)->assertJsonValidationErrors(['amount']);

        // Negatif
        $this->actingAs($this->admin)->postJson('/api/admin/finance/transactions', [
            'type' => 'income',
            'category_id' => $this->catIncome->id,
            'amount' => -50000,
            'transaction_date' => now()->toDateString(),
            'description' => 'Test Negatif',
        ])->assertStatus(422)->assertJsonValidationErrors(['amount']);

        // Melebihi 1 milyar
        $this->actingAs($this->admin)->postJson('/api/admin/finance/transactions', [
            'type' => 'income',
            'category_id' => $this->catIncome->id,
            'amount' => 1000000001,
            'transaction_date' => now()->toDateString(),
            'description' => 'Test Melebihi 1M',
        ])->assertStatus(422)->assertJsonValidationErrors(['amount']);

        // Desimal string / float
        $this->actingAs($this->admin)->postJson('/api/admin/finance/transactions', [
            'type' => 'income',
            'category_id' => $this->catIncome->id,
            'amount' => 15000.75,
            'transaction_date' => now()->toDateString(),
            'description' => 'Test Desimal',
        ])->assertStatus(422)->assertJsonValidationErrors(['amount']);
    }

    /** 8. Admin biasa DAN superadmin sama-sama bisa mengubah saldo awal & kategori (audit mencatat nilai lama/baru). */
    public function test_both_admin_and_superadmin_can_update_settings_and_categories(): void
    {
        // 1. Admin biasa ubah saldo awal
        $this->actingAs($this->admin)
            ->putJson('/api/admin/finance/settings', [
                'opening_balance' => 1500000,
                'opening_date' => '2026-01-01',
            ])
            ->assertStatus(200)
            ->assertJson(['opening_balance' => 1500000]);

        $logAdmin = DB::table('audit_logs')->where('action', 'finance_opening_changed')->latest()->first();
        $this->assertNotNull($logAdmin);
        $metaAdmin = json_decode($logAdmin->metadata, true);
        $this->assertEquals(0, $metaAdmin['old_balance']);
        $this->assertEquals(1500000, $metaAdmin['new_balance']);

        // 2. Superadmin ubah saldo awal lagi
        $this->actingAs($this->superadmin)
            ->putJson('/api/admin/finance/settings', [
                'opening_balance' => 2000000,
                'opening_date' => '2026-01-01',
            ])
            ->assertStatus(200)
            ->assertJson(['opening_balance' => 2000000]);

        $logSuper = DB::table('audit_logs')->where('action', 'finance_opening_changed')->orderBy('id', 'desc')->first();
        $metaSuper = json_decode($logSuper->metadata, true);
        $this->assertEquals(1500000, $metaSuper['old_balance']);
        $this->assertEquals(2000000, $metaSuper['new_balance']);

        // 3. Admin biasa dan Superadmin buat & ubah kategori
        $this->actingAs($this->admin)
            ->postJson('/api/admin/finance/categories', [
                'name' => 'Sponsorship Khusus',
                'type' => 'income',
                'is_active' => true,
            ])
            ->assertStatus(201);

        $cat = FinanceCategory::where('name', 'Sponsorship Khusus')->first();

        $this->actingAs($this->superadmin)
            ->patchJson("/api/admin/finance/categories/{$cat->id}", [
                'is_active' => false,
            ])
            ->assertStatus(200)
            ->assertJson(['is_active' => false]);
    }

    /** 9. Counterparty tidak bocor kecuali counterparty_public=true. */
    public function test_counterparty_visibility_policy(): void
    {
        FinanceSetting::getSettings()->update(['public_mode' => 'open']);

        // 1. counterparty_public = false
        FinanceTransaction::create([
            'type' => 'income',
            'category_id' => $this->catIncome->id,
            'amount' => 500000,
            'transaction_date' => now()->toDateString(),
            'description' => 'Sumbangan Warga',
            'counterparty' => 'Bapak Hartono Rumah No 5',
            'counterparty_public' => false,
            'status' => 'published',
            'published_at' => now(),
        ]);

        // 2. counterparty_public = true
        FinanceTransaction::create([
            'type' => 'income',
            'category_id' => $this->catIncome->id,
            'amount' => 1000000,
            'transaction_date' => now()->toDateString(),
            'description' => 'Sponsorship Perusahaan',
            'counterparty' => 'PT Sumber Rejeki Berkah',
            'counterparty_public' => true,
            'status' => 'published',
            'published_at' => now(),
        ]);

        $res = $this->getJson('/api/public/finance/transactions');
        $res->assertStatus(200);
        $data = $res->json('data');

        $this->assertCount(2, $data);
        // Transaksi 1: disamarkan jadi Warga/Donatur
        $this->assertEquals('Warga/Donatur', $data[1]['counterparty_label']);
        $this->assertStringNotContainsString('Hartono', json_encode($data[1]));

        // Transaksi 2: tampil nama perusahaannya
        $this->assertEquals('PT Sumber Rejeki Berkah', $data[0]['counterparty_label']);
    }

    /** 10. Bukti nota tersimpan di disk private dan hanya dapat diakses admin login. */
    public function test_proof_storage_private_and_access_controlled(): void
    {
        Storage::fake('local');

        $tx = FinanceTransaction::create([
            'type' => 'expense',
            'category_id' => $this->catExpense->id,
            'amount' => 125000,
            'transaction_date' => now()->toDateString(),
            'description' => 'Beli Baterai Mic Balai RT',
            'status' => 'draft',
            'proof_path' => 'finance_proofs/dummy.jpg',
        ]);
        Storage::disk('local')->put('finance_proofs/dummy.jpg', 'binary_content');

        // 1. Publik (tanpa login) mencoba ambil bukti -> 401
        $this->getJson("/api/admin/finance/transactions/{$tx->id}/proof")
            ->assertStatus(401);

        // 2. Admin login dapat mengambil bukti nota
        $streamRes = $this->actingAs($this->admin)
            ->get("/api/admin/finance/transactions/{$tx->id}/proof");
        $streamRes->assertStatus(200);

        // 3. Upload bukti nota baru menggantikan yang lama
        $fakeImage = UploadedFile::fake()->image('nota.jpg', 600, 600);
        $uploadRes = $this->actingAs($this->admin)
            ->postJson("/api/admin/finance/transactions/{$tx->id}/proof", [
                'proof' => $fakeImage,
            ]);
        $uploadRes->assertStatus(200);

        $tx->refresh();
        $this->assertNotNull($tx->proof_path);
        // Pastikan tersimpan di disk local (private), BUKAN di disk public
        Storage::disk('local')->assertExists($tx->proof_path);
        Storage::disk('public')->assertMissing($tx->proof_path);

        // 4. Hapus bukti nota
        $this->actingAs($this->admin)
            ->deleteJson("/api/admin/finance/transactions/{$tx->id}/proof")
            ->assertStatus(200);

        $tx->refresh();
        $this->assertNull($tx->proof_path);
    }

    /** 11. Unggahan bukti palsu / non-gambar / > 2MB ditolak. */
    public function test_invalid_proof_upload_rejected(): void
    {
        Storage::fake('local');

        $tx = FinanceTransaction::create([
            'type' => 'expense',
            'category_id' => $this->catExpense->id,
            'amount' => 50000,
            'transaction_date' => now()->toDateString(),
            'description' => 'Beli Alat Tulis',
            'status' => 'draft',
        ]);

        // Berkas teks palsu dinamai jpg
        $fakeTxt = UploadedFile::fake()->create('fake_nota.jpg', 10, 'text/plain');
        $this->actingAs($this->admin)
            ->postJson("/api/admin/finance/transactions/{$tx->id}/proof", ['proof' => $fakeTxt])
            ->assertStatus(422);

        // Berkas lebih dari 2MB
        $oversized = UploadedFile::fake()->image('big_nota.jpg')->size(2500);
        $this->actingAs($this->admin)
            ->postJson("/api/admin/finance/transactions/{$tx->id}/proof", ['proof' => $oversized])
            ->assertStatus(422);
    }

    /** 12. Ekspor CSV melindungi formula injection dan menyertakan UTF-8 BOM. */
    public function test_csv_export_protects_formula_injection_and_includes_bom(): void
    {
        FinanceTransaction::create([
            'type' => 'income',
            'category_id' => $this->catIncome->id,
            'amount' => 100000,
            'transaction_date' => '2026-06-15',
            'description' => '=1+1 DDE Command Test',
            'counterparty' => '@MaliciousUser',
            'status' => 'published',
            'published_at' => now(),
        ]);

        $response = $this->actingAs($this->admin)
            ->get('/api/admin/finance/export?year=2026');

        $response->assertStatus(200);
        $this->assertTrue($response->headers->contains('content-type', 'text/csv; charset=UTF-8'));

        $content = $response->streamedContent();

        // 1. Cek adanya BOM UTF-8 di byte awal
        $this->assertStringStartsWith("\xEF\xBB\xBF", $content);

        // 2. Cek formula injection disanitasi dengan awalan single quote (')
        $this->assertStringContainsString("'=1+1 DDE Command Test", $content);
        $this->assertStringContainsString("'@MaliciousUser", $content);
    }

    /** 13. Unauthenticated requests to admin routes return 401. */
    public function test_admin_routes_require_authentication(): void
    {
        $this->getJson('/api/admin/finance/categories')->assertStatus(401);
        $this->getJson('/api/admin/finance/settings')->assertStatus(401);
        $this->getJson('/api/admin/finance/transactions')->assertStatus(401);
        $this->getJson('/api/admin/finance/export')->assertStatus(401);
    }

    /** 14. Admin dan Superadmin sama-sama bisa CRUD, publish, dan koreksi transaksi. */
    public function test_both_admin_and_superadmin_can_crud_publish_and_correct(): void
    {
        // Admin membuat draft
        $resStore = $this->actingAs($this->admin)
            ->postJson('/api/admin/finance/transactions', [
                'type' => 'income',
                'category_id' => $this->catIncome->id,
                'amount' => 250000,
                'transaction_date' => '2026-07-01',
                'description' => 'Iuran Warga Gang 4',
                'status' => 'draft',
            ]);
        $resStore->assertStatus(201);
        $txId = $resStore->json('id');

        // Superadmin mengubah draft
        $this->actingAs($this->superadmin)
            ->patchJson("/api/admin/finance/transactions/{$txId}", [
                'amount' => 300000,
            ])
            ->assertStatus(200);

        // Admin menerbitkan transaksi
        $this->actingAs($this->admin)
            ->postJson("/api/admin/finance/transactions/{$txId}/publish")
            ->assertStatus(200)
            ->assertJson(['status' => 'published']);

        // Superadmin mengoreksi transaksi
        $this->actingAs($this->superadmin)
            ->postJson("/api/admin/finance/transactions/{$txId}/correct", [
                'correction_reason' => 'Perbaikan data oleh superadmin',
            ])
            ->assertStatus(201);
    }

    /** 15. Summary tahunan per bulan dan per kategori dihitung akurat. */
    public function test_summary_monthly_and_category_breakdown(): void
    {
        FinanceSetting::getSettings()->update(['public_mode' => 'open']);

        // Pemasukan Mei: 500.000
        FinanceTransaction::create([
            'type' => 'income',
            'category_id' => $this->catIncome->id,
            'amount' => 500000,
            'transaction_date' => '2026-05-15',
            'description' => 'Pemasukan Mei',
            'status' => 'published',
            'published_at' => now(),
        ]);

        // Pengeluaran Mei: 200.000
        FinanceTransaction::create([
            'type' => 'expense',
            'category_id' => $this->catExpense->id,
            'amount' => 200000,
            'transaction_date' => '2026-05-20',
            'description' => 'Pengeluaran Mei',
            'status' => 'published',
            'published_at' => now(),
        ]);

        // Pemasukan Juni: 300.000
        FinanceTransaction::create([
            'type' => 'income',
            'category_id' => $this->catIncome->id,
            'amount' => 300000,
            'transaction_date' => '2026-06-10',
            'description' => 'Pemasukan Juni',
            'status' => 'published',
            'published_at' => now(),
        ]);

        $res = $this->getJson('/api/public/finance/summary?year=2026');
        $res->assertStatus(200);

        $monthly = $res->json('monthly');
        // Bulan Mei (index 4)
        $this->assertEquals(500000, $monthly[4]['income']);
        $this->assertEquals(200000, $monthly[4]['expense']);
        $this->assertEquals(300000, $monthly[4]['net']);

        // Bulan Juni (index 5)
        $this->assertEquals(300000, $monthly[5]['income']);
        $this->assertEquals(0, $monthly[5]['expense']);
        $this->assertEquals(300000, $monthly[5]['net']);

        $byCategory = $res->json('by_category');
        $this->assertNotEmpty($byCategory['income']);
        $this->assertNotEmpty($byCategory['expense']);
    }

    /** 16. Audit log tercatat untuk aksi-aksi keuangan. */
    public function test_audit_logs_recorded_for_finance_actions(): void
    {
        $this->actingAs($this->admin)->postJson('/api/admin/finance/transactions', [
            'type' => 'income',
            'category_id' => $this->catIncome->id,
            'amount' => 100000,
            'transaction_date' => now()->toDateString(),
            'description' => 'Uji Audit Keuangan',
            'status' => 'draft',
        ]);

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'finance_tx_created',
        ]);
    }

    /** 17. Admin dan Superadmin dapat menghapus kategori yang belum terikat transaksi. */
    public function test_admin_can_delete_unused_category(): void
    {
        $newCat = FinanceCategory::create([
            'name' => 'Kategori Sementara',
            'type' => 'expense',
            'is_active' => true,
        ]);

        $res = $this->actingAs($this->admin)->deleteJson("/api/admin/finance/categories/{$newCat->id}");
        $res->assertOk()
            ->assertJson(['message' => 'Kategori berhasil dihapus.']);

        $this->assertDatabaseMissing('finance_categories', [
            'id' => $newCat->id,
        ]);

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'finance_category_deleted',
        ]);
    }

    /** 18. Kategori yang sudah memiliki transaksi tidak dapat dihapus (422). */
    public function test_cannot_delete_category_with_transactions(): void
    {
        FinanceTransaction::create([
            'type' => 'income',
            'category_id' => $this->catIncome->id,
            'amount' => 50000,
            'transaction_date' => now()->toDateString(),
            'description' => 'Iuran Warga RT',
            'status' => 'draft',
        ]);

        $res = $this->actingAs($this->admin)->deleteJson("/api/admin/finance/categories/{$this->catIncome->id}");
        $res->assertStatus(422)
            ->assertJsonValidationErrors(['category']);

        $this->assertDatabaseHas('finance_categories', [
            'id' => $this->catIncome->id,
        ]);
    }

    /** 19. Endpoint public finance summary mengembalikan last_published_at null jika belum ada, dan ISO date jika ada. */
    public function test_public_finance_summary_returns_last_published_at(): void
    {
        FinanceSetting::getSettings()->update(['public_mode' => 'open']);

        $resEmpty = $this->getJson('/api/public/finance/summary');
        $resEmpty->assertOk();
        $this->assertNull($resEmpty->json('last_published_at'));

        FinanceTransaction::create([
            'type' => 'income',
            'category_id' => $this->catIncome->id,
            'amount' => 150000,
            'transaction_date' => now()->toDateString(),
            'description' => 'Donasi Warga',
            'status' => 'published',
            'published_at' => now(),
        ]);

        $resWithTx = $this->getJson('/api/public/finance/summary');
        $resWithTx->assertOk();
        $this->assertNotNull($resWithTx->json('last_published_at'));
    }

    /** 20. Mode tampilan publik default code, terkunci tanpa kebocoran data, hidden -> 403, open -> 200. */
    public function test_public_finance_modes_code_hidden_and_open_without_data_leak(): void
    {
        $settings = FinanceSetting::getSettings();
        $settings->update(['opening_balance' => 999000]);

        FinanceTransaction::create([
            'type' => 'income',
            'category_id' => $this->catIncome->id,
            'amount' => 123456,
            'transaction_date' => '2023-04-10',
            'description' => 'Transaksi Rahasia Terkunci',
            'status' => 'published',
            'published_at' => now(),
        ]);

        // Default mode = code, terkunci
        $this->getJson('/api/public/finance/status')
            ->assertOk()
            ->assertExactJson(['mode' => 'code', 'unlocked' => false]);

        foreach (['/api/public/finance/summary', '/api/public/finance/transactions', '/api/public/finance/categories'] as $endpoint) {
            $res = $this->getJson($endpoint);
            $res->assertStatus(403)
                ->assertExactJson(['mode' => 'code', 'locked' => true]);
            $body = $res->getContent();
            $this->assertStringNotContainsString('999000', $body);
            $this->assertStringNotContainsString('123456', $body);
            $this->assertStringNotContainsString('Transaksi Rahasia Terkunci', $body);
        }

        // Mode hidden -> 403 {mode: hidden}, unlock pun ditolak
        $this->actingAs($this->admin)
            ->putJson('/api/admin/finance/settings', ['public_mode' => 'hidden'])
            ->assertOk()
            ->assertJson(['public_mode' => 'hidden']);

        $this->getJson('/api/public/finance/status')
            ->assertOk()
            ->assertExactJson(['mode' => 'hidden', 'unlocked' => false]);

        foreach (['/api/public/finance/summary', '/api/public/finance/transactions', '/api/public/finance/categories'] as $endpoint) {
            $res = $this->getJson($endpoint);
            $res->assertStatus(403)
                ->assertExactJson(['mode' => 'hidden']);
            $this->assertStringNotContainsString('Transaksi Rahasia Terkunci', $res->getContent());
        }

        $this->postJson('/api/public/finance/unlock', ['code' => $settings->fresh()->getPlainAccessCode()])
            ->assertStatus(403);

        // Mode open -> langsung terbuka
        $this->actingAs($this->superadmin)
            ->putJson('/api/admin/finance/settings', ['public_mode' => 'open'])
            ->assertOk()
            ->assertJson(['public_mode' => 'open']);

        $this->getJson('/api/public/finance/status')
            ->assertOk()
            ->assertExactJson(['mode' => 'open', 'unlocked' => true]);

        $summaryRes = $this->getJson('/api/public/finance/summary')->assertOk();
        $years = $summaryRes->json('available_years');
        $this->assertContains(2023, $years);
        $this->assertContains((int) now('Asia/Jakarta')->year, $years);
    }

    /** 21. Unlock mengeset cookie HttpOnly dan regenerasi kode membatalkan semua cookie lama + audit aman. */
    public function test_unlock_cookie_httponly_and_regenerate_invalidates_old_cookie_with_safe_audit(): void
    {
        $settings = FinanceSetting::getSettings();
        $plainCode = $settings->getPlainAccessCode();

        // Pastikan di DB tersimpan terenkripsi, bukan plain text
        $rawColumn = DB::table('finance_settings')->where('id', $settings->id)->value('access_code');
        $this->assertNotEmpty($rawColumn);
        $this->assertNotSame($plainCode, $rawColumn);
        $this->assertSame(8, strlen($plainCode));
        $this->assertDoesNotMatchRegularExpression('/[0O1IL]/', $plainCode);

        $unlockRes = $this->postJson('/api/public/finance/unlock', [
            'code' => strtolower($plainCode),
        ]);

        $unlockRes->assertOk()
            ->assertJson(['mode' => 'code', 'unlocked' => true]);

        $cookie = $unlockRes->getCookie('katar_finance_access', false);
        $this->assertNotNull($cookie);
        $this->assertTrue($cookie->isHttpOnly());
        $this->assertSame('lax', $cookie->getSameSite());
        $cookieValue = $cookie->getValue();

        // Cookie valid membuka akses status, summary, transactions, dan categories
        $this->withCredentials()
            ->withUnencryptedCookie('katar_finance_access', $cookieValue)
            ->getJson('/api/public/finance/status')
            ->assertOk()
            ->assertExactJson(['mode' => 'code', 'unlocked' => true]);

        $this->withCredentials()
            ->withUnencryptedCookie('katar_finance_access', $cookieValue)
            ->getJson('/api/public/finance/summary')
            ->assertOk();

        // Admin regenerasi kode -> access_version naik & cookie lama langsung ditolak
        $regenRes = $this->actingAs($this->admin)
            ->postJson('/api/admin/finance/settings/regenerate-code');

        $regenRes->assertOk()
            ->assertJson(['access_version' => 2]);

        $newCode = $regenRes->json('access_code');
        $this->assertSame(8, strlen($newCode));
        $this->assertNotSame($plainCode, $newCode);

        $this->withCredentials()
            ->withUnencryptedCookie('katar_finance_access', $cookieValue)
            ->getJson('/api/public/finance/summary')
            ->assertStatus(403)
            ->assertExactJson(['mode' => 'code', 'locked' => true]);

        // Audit tercatat tanpa membocorkan plain access code
        $regenAudit = DB::table('audit_logs')->where('action', 'finance_access_code_regenerated')->latest('id')->first();
        $this->assertNotNull($regenAudit);
        $this->assertStringNotContainsString($newCode, (string) $regenAudit->metadata);
        $this->assertStringNotContainsString($plainCode, (string) $regenAudit->metadata);
    }

    /** 22. Kode salah mengembalikan pesan generik dan terkena throttle 5/menit per IP; admin settings butuh login. */
    public function test_unlock_wrong_code_throttled_and_admin_endpoints_require_auth(): void
    {
        FinanceSetting::getSettings();

        // Unauthenticated admin settings
        $this->getJson('/api/admin/finance/settings')->assertStatus(401);
        $this->putJson('/api/admin/finance/settings', ['public_mode' => 'open'])->assertStatus(401);
        $this->postJson('/api/admin/finance/settings/regenerate-code')->assertStatus(401);

        // Admin login bisa baca access_code dan access_code_created_at
        $this->actingAs($this->admin)
            ->getJson('/api/admin/finance/settings')
            ->assertOk()
            ->assertJsonStructure([
                'opening_balance',
                'opening_date',
                'public_mode',
                'access_code',
                'access_version',
                'access_code_created_at',
            ]);

        // 5 percobaan salah -> 403 generik, ke-6 -> 429 dengan header no-store & Vary: Cookie
        for ($i = 0; $i < 5; $i++) {
            $this->withServerVariables(['REMOTE_ADDR' => '10.10.10.55'])
                ->postJson('/api/public/finance/unlock', ['code' => 'WRONG999'])
                ->assertStatus(403)
                ->assertExactJson(['message' => 'Kode akses tidak valid.']);
        }

        $throttleRes = $this->withServerVariables(['REMOTE_ADDR' => '10.10.10.55'])
            ->postJson('/api/public/finance/unlock', ['code' => 'WRONG999'])
            ->assertStatus(429);
        $this->assertStringContainsString('no-store', (string) $throttleRes->headers->get('Cache-Control'));
        $this->assertStringContainsString('private', (string) $throttleRes->headers->get('Cache-Control'));
        $this->assertSame('Cookie', $throttleRes->headers->get('Vary'));
    }

    /** 23. Cache-Control private, no-store dan Vary: Cookie pada seluruh respons 200 dan 403 untuk semua mode. */
    public function test_public_finance_cache_headers_across_all_modes_and_statuses(): void
    {
        $settings = FinanceSetting::getSettings();
        $code = $settings->getPlainAccessCode();

        // Mode code tanpa cookie: status (200) & data (403)
        $statusLocked = $this->getJson('/api/public/finance/status')->assertOk();
        $this->assertSame('Cookie', $statusLocked->headers->get('Vary'));
        $this->assertStringContainsString('no-store', (string) $statusLocked->headers->get('Cache-Control'));
        $this->assertStringContainsString('private', (string) $statusLocked->headers->get('Cache-Control'));
        $this->assertStringNotContainsString('public', (string) $statusLocked->headers->get('Cache-Control'));

        foreach (['/api/public/finance/summary', '/api/public/finance/transactions', '/api/public/finance/categories'] as $uri) {
            $res = $this->getJson($uri)->assertStatus(403);
            $this->assertSame('Cookie', $res->headers->get('Vary'));
            $this->assertStringContainsString('no-store', (string) $res->headers->get('Cache-Control'));
            $this->assertStringContainsString('private', (string) $res->headers->get('Cache-Control'));
        }

        // Mode code dengan cookie valid: 200
        $cookieVal = $this->postJson('/api/public/finance/unlock', ['code' => $code])
            ->getCookie('katar_finance_access', false)
            ->getValue();

        foreach (['/api/public/finance/status', '/api/public/finance/summary', '/api/public/finance/transactions', '/api/public/finance/categories'] as $uri) {
            $res = $this->withCredentials()->withUnencryptedCookie('katar_finance_access', $cookieVal)->getJson($uri)->assertOk();
            $this->assertSame('Cookie', $res->headers->get('Vary'));
            $this->assertStringContainsString('no-store', (string) $res->headers->get('Cache-Control'));
            $this->assertStringContainsString('private', (string) $res->headers->get('Cache-Control'));
            $this->assertStringNotContainsString('public', (string) $res->headers->get('Cache-Control'));
            $this->assertStringNotContainsString('max-age', (string) $res->headers->get('Cache-Control'));
        }

        // Mode hidden: status (200) & data (403)
        $settings->update(['public_mode' => 'hidden']);
        $hiddenStatus = $this->getJson('/api/public/finance/status')->assertOk();
        $this->assertSame('Cookie', $hiddenStatus->headers->get('Vary'));
        $this->assertStringContainsString('no-store', (string) $hiddenStatus->headers->get('Cache-Control'));

        $hiddenSummary = $this->getJson('/api/public/finance/summary')->assertStatus(403);
        $this->assertSame('Cookie', $hiddenSummary->headers->get('Vary'));
        $this->assertStringContainsString('no-store', (string) $hiddenSummary->headers->get('Cache-Control'));

        // Mode open: tetap private, no-store dan Vary: Cookie (tidak boleh public, max-age)
        $settings->update(['public_mode' => 'open']);
        foreach (['/api/public/finance/status', '/api/public/finance/summary', '/api/public/finance/transactions', '/api/public/finance/categories'] as $uri) {
            $res = $this->getJson($uri)->assertOk();
            $this->assertSame('Cookie', $res->headers->get('Vary'));
            $this->assertStringContainsString('no-store', (string) $res->headers->get('Cache-Control'));
            $this->assertStringContainsString('private', (string) $res->headers->get('Cache-Control'));
            $this->assertStringNotContainsString('public', (string) $res->headers->get('Cache-Control'));
            $this->assertStringNotContainsString('max-age', (string) $res->headers->get('Cache-Control'));
        }
    }

    /** 24. Klien lain & admin yang login tanpa cookie warga tetap terkunci di endpoint publik; lock menghapus cookie. */
    public function test_logged_in_admin_without_citizen_cookie_is_locked_and_lock_endpoint_clears_cookie(): void
    {
        $settings = FinanceSetting::getSettings();
        $code = $settings->getPlainAccessCode();

        // Klien A membuka akses
        $cookieVal = $this->postJson('/api/public/finance/unlock', ['code' => $code])
            ->assertOk()
            ->getCookie('katar_finance_access', false)
            ->getValue();

        $this->withCredentials()
            ->withUnencryptedCookie('katar_finance_access', $cookieVal)
            ->getJson('/api/public/finance/summary')
            ->assertOk();

        // Klien B tanpa cookie tetap mendapat 403 locked tanpa data
        $this->flushHeaders();
        $clientB = $this->withUnencryptedCookie('katar_finance_access', '')
            ->getJson('/api/public/finance/summary?bypass=1&mode=open', ['X-Bypass' => '1']);
        $clientB->assertStatus(403)->assertExactJson(['mode' => 'code', 'locked' => true]);

        // Admin yang login ke sesi admin TANPA cookie warga tetap terkunci di endpoint publik
        $this->actingAs($this->admin)
            ->withUnencryptedCookie('katar_finance_access', '')
            ->getJson('/api/public/finance/summary')
            ->assertStatus(403)
            ->assertExactJson(['mode' => 'code', 'locked' => true]);

        $this->actingAs($this->admin)
            ->getJson('/api/public/finance/status')
            ->assertOk()
            ->assertExactJson(['mode' => 'code', 'unlocked' => false]);

        // Endpoint lock tanpa login menghapus cookie
        $lockRes = $this->postJson('/api/public/finance/lock');
        $lockRes->assertOk()->assertJson(['locked' => true]);
        $clearedCookie = $lockRes->getCookie('katar_finance_access', false);
        $this->assertNotNull($clearedCookie);
        $this->assertLessThanOrEqual(time(), $clearedCookie->getExpiresTime());
        $this->assertSame('Cookie', $lockRes->headers->get('Vary'));
        $this->assertStringContainsString('no-store', (string) $lockRes->headers->get('Cache-Control'));
    }

    /** 25. Kedaluwarsa bergeser 3 hari, batas mutlak 14 hari, penolakan cookie dimodifikasi, dan Carbon::setTestNow. */
    public function test_sliding_idle_expiry_absolute_14_days_limit_and_tampered_cookie_rejected(): void
    {
        $settings = FinanceSetting::getSettings();
        $code = $settings->getPlainAccessCode();
        $start = Carbon::create(2026, 12, 1, 10, 0, 0, 'Asia/Jakarta');

        try {
            Carbon::setTestNow($start);

            // Unlock hari ke-0
            $unlockRes = $this->postJson('/api/public/finance/unlock', ['code' => $code])->assertOk();
            $cookieDay0 = $unlockRes->getCookie('katar_finance_access', false);
            $this->assertNotNull($cookieDay0);
            $cookieVal = $cookieDay0->getValue();

            // Hari ke-2 (+48 jam): masih valid & cookie diperpanjang (geser 3 hari ke depan)
            Carbon::setTestNow($start->copy()->addDays(2));
            $day2Res = $this->withCredentials()
                ->withUnencryptedCookie('katar_finance_access', $cookieVal)
                ->getJson('/api/public/finance/summary')
                ->assertOk();
            $cookieDay2 = $day2Res->getCookie('katar_finance_access', false);
            $this->assertNotNull($cookieDay2);
            $this->assertNotSame($cookieVal, $cookieDay2->getValue());
            $this->assertSame($start->copy()->addDays(5)->timestamp, $cookieDay2->getExpiresTime());

            // Cookie dimodifikasi ditolak (403)
            $tampered = substr($cookieDay2->getValue(), 0, -4) . 'ffff';
            $this->withCredentials()
                ->withUnencryptedCookie('katar_finance_access', $tampered)
                ->getJson('/api/public/finance/summary')
                ->assertStatus(403);

            // Jika cookieDay2 tidak dipakai lagi selama 3 hari (ke hari 2 + 3 = hari 5), kedaluwarsa idle
            Carbon::setTestNow($start->copy()->addDays(5));
            $this->withCredentials()
                ->withUnencryptedCookie('katar_finance_access', $cookieDay2->getValue())
                ->getJson('/api/public/finance/summary')
                ->assertStatus(403)
                ->assertExactJson(['mode' => 'code', 'locked' => true]);

            // Uji batas mutlak 14 hari walau dipakai rutin tiap 2 hari sejak hari ke-2 (cookieDay2 punya issuedAt = $start)
            $rollingCookie = $cookieDay2->getValue();
            foreach ([4, 6, 8, 10, 12] as $day) {
                Carbon::setTestNow($start->copy()->addDays($day));
                $res = $this->withCredentials()
                    ->withUnencryptedCookie('katar_finance_access', $rollingCookie)
                    ->getJson('/api/public/finance/summary')
                    ->assertOk();
                $rollingCookie = $res->getCookie('katar_finance_access', false)->getValue();
            }

            // Hari ke-13 + 23 jam masih valid, namun expiry cookie terpotong tepat di batas mutlak hari ke-14
            Carbon::setTestNow($start->copy()->addDays(13)->addHours(23));
            $nearMaxRes = $this->withCredentials()
                ->withUnencryptedCookie('katar_finance_access', $rollingCookie)
                ->getJson('/api/public/finance/summary')
                ->assertOk();
            $nearMaxCookie = $nearMaxRes->getCookie('katar_finance_access', false);
            $this->assertSame($start->copy()->addDays(14)->timestamp, $nearMaxCookie->getExpiresTime());

            // Tepat hari ke-14 -> ditolak walau sebelumnya rutin dipakai
            Carbon::setTestNow($start->copy()->addDays(14));
            $this->withCredentials()
                ->withUnencryptedCookie('katar_finance_access', $nearMaxCookie->getValue())
                ->getJson('/api/public/finance/summary')
                ->assertStatus(403)
                ->assertExactJson(['mode' => 'code', 'locked' => true]);
        } finally {
            Carbon::setTestNow();
        }
    }

    /** 26. access_code_created_at tercatat saat kode dibuat ulang dan tampil di GET settings tanpa bocor di audit. */
    public function test_access_code_created_at_updated_on_regenerate_and_returned_in_settings(): void
    {
        $initialTime = Carbon::create(2026, 11, 1, 8, 0, 0, 'Asia/Jakarta');
        $laterTime = Carbon::create(2026, 12, 2, 18, 0, 0, 'Asia/Jakarta');

        try {
            Carbon::setTestNow($initialTime);
            $settings = FinanceSetting::getSettings();
            $this->assertNotNull($settings->access_code_created_at);

            $getRes1 = $this->actingAs($this->admin)
                ->getJson('/api/admin/finance/settings')
                ->assertOk();
            $this->assertSame($initialTime->copy()->utc()->toIso8601String(), Carbon::parse($getRes1->json('access_code_created_at'))->utc()->toIso8601String());

            Carbon::setTestNow($laterTime);
            $regenRes = $this->actingAs($this->admin)
                ->postJson('/api/admin/finance/settings/regenerate-code')
                ->assertOk();

            $this->assertSame($laterTime->copy()->utc()->toIso8601String(), Carbon::parse($regenRes->json('access_code_created_at'))->utc()->toIso8601String());

            $getRes2 = $this->actingAs($this->admin)
                ->getJson('/api/admin/finance/settings')
                ->assertOk();
            $this->assertSame($laterTime->copy()->utc()->toIso8601String(), Carbon::parse($getRes2->json('access_code_created_at'))->utc()->toIso8601String());

            // Audit tidak menyimpan access_code
            $newCode = $regenRes->json('access_code');
            $audit = DB::table('audit_logs')->where('action', 'finance_access_code_regenerated')->latest('id')->first();
            $this->assertNotNull($audit);
            $this->assertStringNotContainsString($newCode, (string) $audit->metadata);
        } finally {
            Carbon::setTestNow();
        }
    }
}
