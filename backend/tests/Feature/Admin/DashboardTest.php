<?php

namespace Tests\Feature\Admin;

use App\Enums\UserRole;
use App\Models\Album;
use App\Models\Aspiration;
use App\Models\Event;
use App\Models\FinanceCategory;
use App\Models\FinanceSetting;
use App\Models\FinanceTransaction;
use App\Models\User;
use App\Services\AuditLogger;
use Database\Seeders\FinanceSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DashboardTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;
    private User $superadmin;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(FinanceSeeder::class);

        $this->admin = User::factory()->create([
            'name' => 'Admin Pengurus',
            'username' => 'admin_' . uniqid(),
            'role' => UserRole::ADMIN->value,
            'is_active' => true,
            'must_change_password' => false,
        ]);

        $this->superadmin = User::factory()->create([
            'name' => 'Superadmin RT',
            'username' => 'superadmin_' . uniqid(),
            'role' => UserRole::SUPERADMIN->value,
            'is_active' => true,
            'must_change_password' => false,
        ]);
    }

    public function test_dashboard_requires_authentication(): void
    {
        $this->getJson('/api/admin/dashboard')->assertStatus(401);
    }

    public function test_admin_and_superadmin_can_access_dashboard_with_accurate_data_and_no_sensitive_fields(): void
    {
        FinanceSetting::getSettings()->update(['opening_balance' => 1000000]);

        $catIncome = FinanceCategory::where('type', 'income')->first();
        $catExpense = FinanceCategory::where('type', 'expense')->first();

        FinanceTransaction::create([
            'type' => 'income',
            'category_id' => $catIncome->id,
            'amount' => 250000,
            'transaction_date' => now('Asia/Jakarta')->toDateString(),
            'description' => 'Iuran Bulanan',
            'status' => 'published',
            'published_at' => now(),
        ]);

        FinanceTransaction::create([
            'type' => 'expense',
            'category_id' => $catExpense->id,
            'amount' => 50000,
            'transaction_date' => now('Asia/Jakarta')->toDateString(),
            'description' => 'Konsumsi Rapat',
            'status' => 'published',
            'published_at' => now(),
        ]);

        FinanceTransaction::create([
            'type' => 'income',
            'category_id' => $catIncome->id,
            'amount' => 999999,
            'transaction_date' => now('Asia/Jakarta')->toDateString(),
            'description' => 'Draft belum terbit',
            'status' => 'draft',
        ]);

        Aspiration::create([
            'tracking_code' => 'ASP-TEST-1234',
            'category' => 'saran',
            'subject' => 'Usulan Lampu Jalan',
            'message' => 'Mohon tambah lampu di gang sebelah pos ronda.',
            'status' => 'new',
            'ip_hash' => hash('sha256', '127.0.0.1'),
        ]);

        Event::create([
            'title' => 'Kerja Bakti',
            'slug' => 'kerja-bakti',
            'summary' => 'Bersih lingkungan',
            'description' => 'Detail kerja bakti',
            'category' => 'Kegiatan',
            'starts_at' => now()->addDays(2),
            'status' => 'draft',
        ]);

        Album::create([
            'title' => 'Dokumentasi Draft',
            'slug' => 'dokumentasi-draft',
            'status' => 'draft',
        ]);

        AuditLogger::log($this->admin, 'finance_tx_published', null, [
            'secret_note' => 'tidak boleh bocor',
        ]);

        $response = $this->actingAs($this->admin)
            ->getJson('/api/admin/dashboard')
            ->assertStatus(200)
            ->assertJsonPath('attention.aspirations_new', 1)
            ->assertJsonPath('attention.events_draft', 1)
            ->assertJsonPath('attention.albums_draft', 1)
            ->assertJsonPath('attention.finance_draft', 1)
            ->assertJsonPath('finance.balance', 1200000)
            ->assertJsonPath('finance.income_month', 250000)
            ->assertJsonPath('finance.expense_month', 50000);

        $json = $response->json();
        $this->assertNotNull($json['finance']['last_published_at']);
        $this->assertCount(1, $json['upcoming_events']);
        $this->assertSame([], $json['recent_activity']);

        // Superadmin menerima recent_activity dengan label Indonesia tanpa field sensitif
        $superJson = $this->actingAs($this->superadmin)
            ->getJson('/api/admin/dashboard')
            ->assertStatus(200)
            ->assertJsonPath('finance.balance', 1200000)
            ->json();

        $this->assertNotEmpty($superJson['recent_activity']);
        $firstActivity = $superJson['recent_activity'][0];
        $this->assertArrayHasKey('action', $firstActivity);
        $this->assertArrayHasKey('label_id', $firstActivity);
        $this->assertArrayHasKey('actor_name', $firstActivity);
        $this->assertArrayHasKey('created_at', $firstActivity);
        $this->assertArrayNotHasKey('ip_address', $firstActivity);
        $this->assertArrayNotHasKey('metadata', $firstActivity);
    }

    public function test_recent_activity_only_visible_to_superadmin_and_labels_are_indonesian(): void
    {
        $pengurusA = User::factory()->create([
            'name' => 'Pengurus Humas A',
            'username' => 'humas_a_' . uniqid(),
            'role' => UserRole::PENGURUS->value,
            'bidang' => 'humas',
            'is_active' => true,
            'must_change_password' => false,
        ]);

        $pengurusB = User::factory()->create([
            'name' => 'Pengurus Acara B',
            'username' => 'acara_b_' . uniqid(),
            'role' => UserRole::PENGURUS->value,
            'bidang' => 'acara',
            'is_active' => true,
            'must_change_password' => false,
        ]);

        AuditLogger::log($this->admin, 'login_success');
        AuditLogger::log($this->admin, 'password_changed');
        AuditLogger::log($pengurusA, 'aspiration_status_changed');
        AuditLogger::log($pengurusB, 'event_created');
        AuditLogger::log($this->superadmin, 'logout');

        // Pengurus A hanya melihat aktivitasnya sendiri di my_activity, recent_activity []
        $resA = $this->actingAs($pengurusA)
            ->getJson('/api/admin/dashboard')
            ->assertStatus(200)
            ->assertJsonPath('recent_activity', []);
        $myA = $resA->json('my_activity');
        $this->assertCount(1, $myA);
        $this->assertSame('aspiration_status_changed', $myA[0]['action']);
        $this->assertSame('Mengubah status aspirasi', $myA[0]['label_id']);
        $this->assertSame('Pengurus Humas A', $myA[0]['actor_name']);

        // Pengurus B tidak melihat aktivitas Pengurus A maupun akun lain
        $resB = $this->actingAs($pengurusB)
            ->getJson('/api/admin/dashboard')
            ->assertStatus(200)
            ->assertJsonPath('recent_activity', []);
        $myB = $resB->json('my_activity');
        $this->assertCount(1, $myB);
        $this->assertSame('event_created', $myB[0]['action']);
        $this->assertSame('Pengurus Acara B', $myB[0]['actor_name']);

        // Admin hanya melihat aktivitasnya sendiri di my_activity, recent_activity []
        $resAdmin = $this->actingAs($this->admin)
            ->getJson('/api/admin/dashboard')
            ->assertStatus(200)
            ->assertJsonPath('recent_activity', []);
        $myAdmin = $resAdmin->json('my_activity');
        $this->assertCount(2, $myAdmin);
        $this->assertSame(['password_changed', 'login_success'], array_column($myAdmin, 'action'));

        // Superadmin melihat recent_activity lintas akun dan my_activity miliknya sendiri
        $superRes = $this->actingAs($this->superadmin)
            ->getJson('/api/admin/dashboard')
            ->assertStatus(200);

        $activities = collect($superRes->json('recent_activity'))->keyBy('action');
        $this->assertCount(5, $superRes->json('recent_activity'));
        $this->assertSame('Berhasil masuk', $activities['login_success']['label_id']);
        $this->assertSame('Mengganti kata sandi', $activities['password_changed']['label_id']);
        $this->assertSame('Keluar dari panel admin', $activities['logout']['label_id']);

        $mySuper = $superRes->json('my_activity');
        $this->assertCount(1, $mySuper);
        $this->assertSame('logout', $mySuper[0]['action']);
        $this->assertSame('Superadmin RT', $mySuper[0]['actor_name']);
    }
}
