<?php

namespace Tests\Feature\Admin;

use App\Enums\UserRole;
use App\Models\Album;
use App\Models\Aspiration;
use App\Models\Event;
use App\Models\FinanceCategory;
use App\Models\FinanceSetting;
use App\Models\FinanceTransaction;
use App\Models\OrganizationDivision;
use App\Models\OrganizationMember;
use App\Models\OrganizationProfile;
use App\Models\User;
use App\Services\AuditLogger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Tests\TestCase;

class PermissionAndBidangTest extends TestCase
{
    use RefreshDatabase;

    private array $headers = [
        'Accept' => 'application/json',
        'Origin' => 'http://localhost:5173',
    ];

    private function seedProfile(): void
    {
        OrganizationProfile::create([
            'name' => 'Karang Taruna RT 001',
            'short_name' => 'Katar 01',
            'about' => 'Organisasi kepemudaan RT 001 RW 004.',
            'vision' => 'Pemuda aktif dan kreatif.',
            'missions' => ['Membangun kebersamaan'],
            'address' => 'Jatibening Baru',
            'whatsapp' => '081234567890',
            'email' => 'katar@example.test',
        ]);
    }

    public function test_pengurus_permission_matrix_for_all_seven_bidang(): void
    {
        $this->seedProfile();

        $matrix = [
            'sekretaris' => [
                'allow' => ['GET', '/api/admin/profile', 200],
                'deny' => ['GET', '/api/admin/finance/transactions', 403],
            ],
            'bendahara' => [
                'allow' => ['GET', '/api/admin/finance/settings', 200],
                'deny' => ['GET', '/api/admin/events', 403],
            ],
            'usaha' => [
                'allow' => ['GET', '/api/admin/finance/transactions', 200],
                'deny' => ['GET', '/api/admin/finance/settings', 403],
            ],
            'humas' => [
                'allow' => ['GET', '/api/admin/aspirations', 200],
                'deny' => ['GET', '/api/admin/events', 403],
            ],
            'acara' => [
                'allow' => ['GET', '/api/admin/events', 200],
                'deny' => ['GET', '/api/admin/aspirations', 403],
            ],
            'kesenian_olahraga' => [
                'allow' => ['GET', '/api/admin/albums', 200],
                'deny' => ['GET', '/api/admin/profile', 403],
            ],
            'logistik' => [
                'allow' => ['GET', '/api/admin/events', 200],
                'deny' => ['GET', '/api/admin/albums', 403],
            ],
        ];

        foreach ($matrix as $bidang => $checks) {
            $user = User::factory()->create([
                'username' => "pengurus_{$bidang}",
                'role' => UserRole::PENGURUS,
                'bidang' => $bidang,
                'permissions' => null,
                'is_active' => true,
                'must_change_password' => false,
            ]);

            $this->actingAs($user, 'sanctum');

            [$allowMethod, $allowUri, $allowCode] = $checks['allow'];
            $this->json($allowMethod, $allowUri, [], $this->headers)->assertStatus($allowCode);

            [$denyMethod, $denyUri, $denyCode] = $checks['deny'];
            $this->json($denyMethod, $denyUri, [], $this->headers)->assertStatus($denyCode);

            // Pengurus tidak boleh mengakses Manajemen Akun
            $this->getJson('/api/admin/users', $this->headers)->assertStatus(403);
            $this->getJson('/api/admin/users/options', $this->headers)->assertStatus(403);
        }
    }

    public function test_admin_and_superadmin_keep_full_module_access(): void
    {
        $this->seedProfile();

        $admin = User::factory()->create([
            'username' => 'adminpenuh',
            'role' => UserRole::ADMIN,
            'is_active' => true,
            'must_change_password' => false,
        ]);

        $super = User::factory()->create([
            'username' => 'superpenuh',
            'role' => UserRole::SUPERADMIN,
            'is_active' => true,
            'must_change_password' => false,
        ]);

        foreach ([$admin, $super] as $actor) {
            $this->actingAs($actor, 'sanctum');
            $this->getJson('/api/admin/profile', $this->headers)->assertStatus(200);
            $this->getJson('/api/admin/events', $this->headers)->assertStatus(200);
            $this->getJson('/api/admin/albums', $this->headers)->assertStatus(200);
            $this->getJson('/api/admin/aspirations', $this->headers)->assertStatus(200);
            $this->getJson('/api/admin/finance/settings', $this->headers)->assertStatus(200);
            $this->getJson('/api/admin/finance/transactions', $this->headers)->assertStatus(200);
        }

        $this->actingAs($admin, 'sanctum');
        $this->getJson('/api/admin/users', $this->headers)->assertStatus(403);

        $this->actingAs($super, 'sanctum');
        $this->getJson('/api/admin/users', $this->headers)->assertStatus(200);
        $this->getJson('/api/admin/users/options', $this->headers)->assertStatus(200);
    }

    public function test_finance_draft_without_publish_can_create_draft_but_forbidden_to_publish(): void
    {
        $usaha = User::factory()->create([
            'username' => 'pengurus_usaha_tx',
            'role' => UserRole::PENGURUS,
            'bidang' => 'usaha',
            'permissions' => null,
            'is_active' => true,
            'must_change_password' => false,
        ]);

        $category = FinanceCategory::create([
            'name' => 'Penjualan Merchandise',
            'type' => 'income',
            'sort_order' => 1,
        ]);

        $this->actingAs($usaha, 'sanctum');

        $createRes = $this->postJson('/api/admin/finance/transactions', [
            'type' => 'income',
            'category_id' => $category->id,
            'transaction_date' => '2026-12-10',
            'amount' => 150000,
            'description' => 'Hasil bazar usaha',
            'counterparty_name' => 'Warga',
            'counterparty_public' => false,
        ], $this->headers);

        $createRes->assertStatus(201);
        $txId = $createRes->json('id');

        $this->postJson("/api/admin/finance/transactions/{$txId}/publish", [], $this->headers)
            ->assertStatus(403);
    }

    public function test_user_management_validation_me_endpoint_and_audit_for_pengurus(): void
    {
        $super = User::factory()->create([
            'username' => 'superakun',
            'role' => UserRole::SUPERADMIN,
            'is_active' => true,
            'must_change_password' => false,
        ]);

        $this->actingAs($super, 'sanctum');

        // Bidang tidak valid ditolak 422
        $this->postJson('/api/admin/users', [
            'name' => 'Pengurus Salah',
            'username' => 'salahbidang',
            'role' => 'pengurus',
            'bidang' => 'tidak_ada',
        ], $this->headers)->assertStatus(422);

        // Izin tidak valid ditolak 422
        $this->postJson('/api/admin/users', [
            'name' => 'Pengurus Izin Salah',
            'username' => 'salahizin',
            'role' => 'pengurus',
            'bidang' => 'humas',
            'permissions' => ['izin.palsu'],
        ], $this->headers)->assertStatus(422);

        // Role superadmin tetap ditolak 422
        $this->postJson('/api/admin/users', [
            'name' => 'Super Baru',
            'username' => 'superbaru',
            'role' => 'superadmin',
        ], $this->headers)->assertStatus(422);

        // Buat pengurus valid dengan preset
        $createRes = $this->postJson('/api/admin/users', [
            'name' => 'Siti Humas',
            'username' => 'sitihumas',
            'role' => 'pengurus',
            'bidang' => 'humas',
        ], $this->headers)->assertStatus(201);

        $targetId = $createRes->json('data.id');
        $this->assertSame('humas', $createRes->json('data.bidang'));
        $this->assertSame('Humas', $createRes->json('data.bidang_label'));
        $this->assertSame(['gallery.manage', 'aspiration.manage'], $createRes->json('data.permissions'));

        // Update bidang & permissions dicatat di audit_logs
        $this->patchJson("/api/admin/users/{$targetId}", [
            'bidang' => 'acara',
            'permissions' => ['agenda.manage'],
        ], $this->headers)->assertStatus(200);

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'user_updated',
            'user_id' => $super->id,
        ]);

        // /api/admin/me memuat bidang, bidang_label, dan permissions
        $pengurus = User::findOrFail($targetId);
        $pengurus->update(['must_change_password' => false]);
        $this->actingAs($pengurus, 'sanctum');

        $this->getJson('/api/admin/me', $this->headers)
            ->assertStatus(200)
            ->assertJson([
                'username' => 'sitihumas',
                'role' => 'pengurus',
                'bidang' => 'acara',
                'bidang_label' => 'Acara',
                'permissions' => ['agenda.manage'],
            ]);
    }

    public function test_aspiration_assigned_bidang_and_public_handled_by_label(): void
    {
        $humas = User::factory()->create([
            'username' => 'humas_tester',
            'role' => UserRole::PENGURUS,
            'bidang' => 'humas',
            'is_active' => true,
            'must_change_password' => false,
        ]);

        $asp1 = Aspiration::create([
            'tracking_code' => 'ASP-ABCD-1234',
            'name' => 'Warga Rahasia',
            'contact' => '08123456789',
            'category' => 'lingkungan',
            'subject' => 'Lampu jalan mati',
            'message' => 'Mohon diperbaiki.',
            'status' => 'in_progress',
            'internal_note' => 'Catatan rahasia internal',
            'is_public' => true,
            'ip_hash' => 'hash-rahasia',
        ]);

        $asp2 = Aspiration::create([
            'tracking_code' => 'ASP-EFGH-5678',
            'category' => 'sosial',
            'subject' => 'Kerja bakti',
            'message' => 'Jadwal minggu depan.',
            'status' => 'read',
            'is_public' => false,
            'ip_hash' => 'hash-asp-2',
        ]);

        $this->actingAs($humas, 'sanctum');

        // Bidang tidak valid ditolak 422
        $this->patchJson("/api/admin/aspirations/{$asp1->id}", [
            'assigned_bidang' => 'bidang_ngawur',
        ], $this->headers)->assertStatus(422);

        // Assign ke logistik + audit
        $this->patchJson("/api/admin/aspirations/{$asp1->id}", [
            'assigned_bidang' => 'logistik',
        ], $this->headers)
            ->assertStatus(200)
            ->assertJsonFragment(['assigned_bidang' => 'logistik']);

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'aspiration_assigned',
            'user_id' => $humas->id,
        ]);

        // Filter ?assigned_bidang=logistik hanya mengembalikan asp1
        $filterRes = $this->getJson('/api/admin/aspirations?assigned_bidang=logistik', $this->headers)
            ->assertStatus(200);
        $this->assertCount(1, $filterRes->json('data'));
        $this->assertSame($asp1->id, $filterRes->json('data.0.id'));

        // Publik track & daftar mengembalikan handled_by_label tanpa membocorkan field internal
        $trackRes = $this->getJson('/api/public/aspirations/track/ASP-ABCD-1234', $this->headers)
            ->assertStatus(200)
            ->assertJson(['handled_by_label' => 'Logistik'])
            ->assertJsonMissing(['internal_note' => 'Catatan rahasia internal'])
            ->assertJsonMissing(['name' => 'Warga Rahasia'])
            ->assertJsonMissing(['contact' => '08123456789'])
            ->assertJsonMissing(['ip_hash' => 'hash-rahasia']);

        $this->assertArrayNotHasKey('assigned_bidang', $trackRes->json());

        $publicList = $this->getJson('/api/public/aspirations', $this->headers)
            ->assertStatus(200);
        $this->assertSame('Logistik', $publicList->json('data.0.handled_by_label'));
        $this->assertArrayNotHasKey('internal_note', $publicList->json('data.0'));
    }

    public function test_event_organizer_bidang_and_public_organizer_label(): void
    {
        $acara = User::factory()->create([
            'username' => 'acara_tester',
            'role' => UserRole::PENGURUS,
            'bidang' => 'acara',
            'is_active' => true,
            'must_change_password' => false,
        ]);

        $this->actingAs($acara, 'sanctum');

        // Bidang tidak valid ditolak 422
        $this->postJson('/api/admin/events', [
            'title' => 'Lomba 17an',
            'summary' => 'Ringkasan lomba.',
            'description' => 'Deskripsi lengkap lomba.',
            'category' => 'perlombaan',
            'organizer_bidang' => 'ngawur',
            'starts_at' => now()->addDays(5)->toIso8601String(),
        ], $this->headers)->assertStatus(422);

        $createRes = $this->postJson('/api/admin/events', [
            'title' => 'Turnamen Futsal RT',
            'summary' => 'Turnamen antar blok.',
            'description' => 'Pertandingan persahabatan warga.',
            'category' => 'olahraga',
            'organizer_bidang' => 'kesenian_olahraga',
            'starts_at' => now()->addDays(5)->toIso8601String(),
            'status' => 'published',
        ], $this->headers)->assertStatus(201);

        $slug = $createRes->json('data.slug');

        $listRes = $this->getJson('/api/public/events', $this->headers)->assertStatus(200);
        $this->assertSame('Kesenian & Olahraga', $listRes->json('data.0.organizer_label'));

        $detailRes = $this->getJson("/api/public/events/{$slug}", $this->headers)->assertStatus(200);
        $this->assertSame('Kesenian & Olahraga', $detailRes->json('data.organizer_label'));
    }

    public function test_dashboard_sections_filtered_by_permission_and_system_for_superadmin(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-12-13 10:00:00', 'Asia/Jakarta'));

        $super = User::factory()->create([
            'name' => 'Super Utama',
            'username' => 'superdash',
            'role' => UserRole::SUPERADMIN,
            'is_active' => true,
            'must_change_password' => false,
            'last_login_at' => now()->subMinutes(10),
        ]);

        $usaha = User::factory()->create([
            'name' => 'Pengurus Usaha',
            'username' => 'usahadash',
            'role' => UserRole::PENGURUS,
            'bidang' => 'usaha',
            'is_active' => true,
            'must_change_password' => false,
            'last_login_at' => now()->subHours(2),
        ]);

        $humas = User::factory()->create([
            'name' => 'Pengurus Humas',
            'username' => 'humasdash',
            'role' => UserRole::PENGURUS,
            'bidang' => 'humas',
            'is_active' => false,
            'must_change_password' => true,
        ]);

        FinanceSetting::create([
            'opening_balance' => 1000000,
            'opening_date' => '2026-01-01',
            'public_mode' => 'code',
            'access_version' => 1,
            'access_code_created_at' => now()->subDays(35),
        ]);

        $cat = FinanceCategory::create(['name' => 'Iuran', 'type' => 'income', 'sort_order' => 1]);
        FinanceTransaction::create([
            'type' => 'income',
            'category_id' => $cat->id,
            'transaction_date' => '2026-12-10',
            'amount' => 250000,
            'description' => 'Iuran masuk',
            'status' => 'published',
            'published_at' => now(),
            'created_by' => $super->id,
        ]);

        Aspiration::create([
            'tracking_code' => 'ASP-DASH-0001',
            'category' => 'sosial',
            'subject' => 'Usulan Humas',
            'message' => 'Detail usulan.',
            'status' => 'new',
            'assigned_bidang' => 'humas',
            'is_public' => false,
            'ip_hash' => 'hash-dash-1',
        ]);

        Event::create([
            'title' => 'Rapat Pengurus',
            'slug' => 'rapat-pengurus',
            'summary' => 'Rapat bulanan.',
            'description' => 'Membahas program kerja.',
            'category' => 'rapat',
            'starts_at' => now()->addDays(2),
            'status' => 'draft',
            'created_by' => $super->id,
        ]);

        Album::create([
            'title' => 'Dokumentasi Kerja Bakti',
            'slug' => 'dokumentasi-kerja-bakti',
            'status' => 'published',
            'created_by' => $super->id,
        ]);

        $div = OrganizationDivision::create(['name' => 'Humas', 'sort_order' => 1]);
        OrganizationMember::create([
            'name' => 'Anggota Satu',
            'position' => 'Koordinator',
            'tier' => 'anggota',
            'division_id' => $div->id,
            'is_visible' => true,
            'sort_order' => 1,
        ]);

        AuditLogger::log($super, 'admin_login', Request::create('/api/admin/login', 'POST'));

        // Usaha hanya punya section finance
        $this->actingAs($usaha, 'sanctum');
        $usahaDash = $this->getJson('/api/admin/dashboard', $this->headers)->assertStatus(200);
        $usahaSections = $usahaDash->json('sections');
        $this->assertArrayHasKey('finance', $usahaSections);
        $this->assertArrayNotHasKey('agenda', $usahaSections);
        $this->assertArrayNotHasKey('gallery', $usahaSections);
        $this->assertArrayNotHasKey('aspirations', $usahaSections);
        $this->assertArrayNotHasKey('profile', $usahaSections);
        $this->assertArrayNotHasKey('system', $usahaSections);
        $this->assertSame(1250000, $usahaSections['finance']['balance']);
        $this->assertSame(35, $usahaSections['finance']['access_code_age_days']);

        // Superadmin mendapat semua section + system
        $this->actingAs($super, 'sanctum');
        $superDash = $this->getJson('/api/admin/dashboard', $this->headers)->assertStatus(200);
        $superSections = $superDash->json('sections');
        $this->assertArrayHasKey('agenda', $superSections);
        $this->assertArrayHasKey('gallery', $superSections);
        $this->assertArrayHasKey('aspirations', $superSections);
        $this->assertArrayHasKey('finance', $superSections);
        $this->assertArrayHasKey('profile', $superSections);
        $this->assertArrayHasKey('system', $superSections);
        $this->assertSame(2, $superSections['system']['users_summary']['active']);
        $this->assertSame(1, $superSections['system']['users_summary']['inactive']);
        $this->assertSame(1, $superSections['system']['users_summary']['must_change_password']);
        $this->assertTrue($superSections['system']['access_code_warning']);
        $this->assertNotEmpty($superSections['system']['recent_logins']);
        $this->assertNotEmpty($superSections['system']['recent_activities']);

        Carbon::setTestNow();
    }
}
