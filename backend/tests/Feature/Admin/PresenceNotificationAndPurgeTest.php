<?php

namespace Tests\Feature\Admin;

use App\Enums\UserRole;
use App\Models\Album;
use App\Models\Aspiration;
use App\Models\Event;
use App\Models\FinanceCategory;
use App\Models\FinanceTransaction;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class PresenceNotificationAndPurgeTest extends TestCase
{
    use RefreshDatabase;

    private array $headers = [
        'Accept' => 'application/json',
        'Origin' => 'http://localhost:5173',
    ];

    public function test_presence_login_logout_online_window_and_throttle_interval(): void
    {
        $now = Carbon::create(2026, 12, 24, 12, 0, 0, 'Asia/Jakarta');
        Carbon::setTestNow($now);

        $super = User::factory()->create([
            'name' => 'Super Presence',
            'username' => 'superpresence',
            'password' => Hash::make('SandiSuper1234'),
            'role' => UserRole::SUPERADMIN->value,
            'is_active' => true,
            'must_change_password' => false,
            'last_seen_at' => null,
        ]);

        // 1. Login mengisi last_seen_at
        $this->postJson('/api/admin/login', [
            'username' => 'superpresence',
            'password' => 'SandiSuper1234',
        ], $this->headers)->assertStatus(200);

        $super->refresh();
        $this->assertNotNull($super->last_seen_at);
        $this->assertTrue($super->isOnline());
        $initialUpdatedAt = $super->updated_at->toIso8601String();

        // 2. Request dalam < 30 detik tidak menulis ulang last_seen_at
        Carbon::setTestNow($now->copy()->addSeconds(15));
        $this->actingAs($super, 'sanctum')
            ->getJson('/api/admin/me', $this->headers)
            ->assertStatus(200);

        $super->refresh();
        $this->assertSame($now->timestamp, $super->last_seen_at->timestamp);

        // 3. Request setelah > 30 detik memperbarui last_seen_at tanpa menyentuh updated_at
        Carbon::setTestNow($now->copy()->addSeconds(45));
        $this->actingAs($super, 'sanctum')
            ->getJson('/api/admin/me', $this->headers)
            ->assertStatus(200);

        $super->refresh();
        $this->assertSame($now->copy()->addSeconds(45)->timestamp, $super->last_seen_at->timestamp);
        $this->assertSame($initialUpdatedAt, $super->updated_at->toIso8601String());

        // 4. isOnline true jika < 5 menit, false jika > 5 menit, false jika null
        Carbon::setTestNow($now->copy()->addMinutes(4));
        $this->assertTrue($super->isOnline());

        Carbon::setTestNow($now->copy()->addMinutes(6));
        $this->assertFalse($super->isOnline());

        // 5. Endpoint GET /api/admin/users menyertakan is_online dan last_seen_at
        $listRes = $this->actingAs($super, 'sanctum')
            ->getJson('/api/admin/users', $this->headers)
            ->assertStatus(200);
        $selfItem = collect($listRes->json('data'))->firstWhere('id', $super->id);
        $this->assertArrayHasKey('is_online', $selfItem);
        $this->assertArrayHasKey('last_seen_at', $selfItem);
        $this->assertTrue($selfItem['is_online']);

        // 6. Logout mengosongkan last_seen_at
        $this->actingAs($super, 'sanctum')
            ->postJson('/api/admin/logout', [], $this->headers)
            ->assertStatus(200);

        $super->refresh();
        $this->assertNull($super->last_seen_at);
        $this->assertFalse($super->isOnline());

        Carbon::setTestNow();
    }

    public function test_purge_audit_logs_permissions_validation_modes_and_self_audit(): void
    {
        $now = Carbon::create(2026, 12, 24, 12, 0, 0, 'Asia/Jakarta');
        Carbon::setTestNow($now);

        $super = User::factory()->create([
            'username' => 'superpurge',
            'role' => UserRole::SUPERADMIN->value,
            'is_active' => true,
            'must_change_password' => false,
        ]);
        $admin = User::factory()->create([
            'username' => 'adminpurge',
            'role' => UserRole::ADMIN->value,
            'is_active' => true,
            'must_change_password' => false,
        ]);

        // 401 tanpa login, 403 untuk admin biasa
        $this->deleteJson('/api/admin/audit-logs', ['mode' => 'all', 'confirm' => 'HAPUS'], $this->headers)
            ->assertStatus(401);
        $this->actingAs($admin, 'sanctum')
            ->deleteJson('/api/admin/audit-logs', ['mode' => 'all', 'confirm' => 'HAPUS'], $this->headers)
            ->assertStatus(403);

        $this->actingAs($super, 'sanctum');

        // Validasi confirm salah & months tidak valid -> 422
        $this->deleteJson('/api/admin/audit-logs', ['mode' => 'all', 'confirm' => 'hapus'], $this->headers)
            ->assertStatus(422);
        $this->deleteJson('/api/admin/audit-logs', ['mode' => 'older_than', 'months' => 2, 'confirm' => 'HAPUS'], $this->headers)
            ->assertStatus(422);

        DB::table('audit_logs')->insert([
            [
                'user_id' => $admin->id,
                'action' => 'login_success',
                'metadata' => json_encode(['x' => 1]),
                'ip_address' => '127.0.0.1',
                'created_at' => $now->copy()->subMonths(4),
                'updated_at' => $now->copy()->subMonths(4),
            ],
            [
                'user_id' => $admin->id,
                'action' => 'logout',
                'metadata' => json_encode(['y' => 2]),
                'ip_address' => '127.0.0.1',
                'created_at' => $now->copy()->subDays(10),
                'updated_at' => $now->copy()->subDays(10),
            ],
        ]);

        // older_than=3 hanya menghapus log 4 bulan lalu, menyisakan log 10 hari lalu + log audit_logs_purged baru
        $olderRes = $this->deleteJson('/api/admin/audit-logs', [
            'mode' => 'older_than',
            'months' => 3,
            'confirm' => 'HAPUS',
        ], $this->headers)->assertStatus(200);

        $this->assertSame(1, $olderRes->json('deleted'));
        $this->assertDatabaseMissing('audit_logs', ['action' => 'login_success']);
        $this->assertDatabaseHas('audit_logs', ['action' => 'logout']);
        $this->assertDatabaseHas('audit_logs', ['action' => 'audit_logs_purged', 'user_id' => $super->id]);

        // Respons tidak memuat metadata/user_agent
        $this->assertArrayNotHasKey('metadata', $olderRes->json());
        $this->assertArrayNotHasKey('user_agent', $olderRes->json());

        // mode=all menghapus semua yang lama, lalu mencatat satu entri audit_logs_purged baru
        $allRes = $this->deleteJson('/api/admin/audit-logs', [
            'mode' => 'all',
            'confirm' => 'HAPUS',
        ], $this->headers)->assertStatus(200);

        $this->assertSame(2, $allRes->json('deleted'));
        $this->assertDatabaseCount('audit_logs', 1);
        $this->assertDatabaseHas('audit_logs', ['action' => 'audit_logs_purged', 'user_id' => $super->id]);

        Carbon::setTestNow();
    }

    public function test_notifications_respect_permissions_and_superadmin_activity_seen(): void
    {
        $now = Carbon::create(2026, 12, 24, 12, 0, 0, 'Asia/Jakarta');
        Carbon::setTestNow($now);

        $super = User::factory()->create([
            'username' => 'supernotif',
            'role' => UserRole::SUPERADMIN->value,
            'is_active' => true,
            'must_change_password' => false,
        ]);
        $admin = User::factory()->create([
            'username' => 'adminnotif',
            'role' => UserRole::ADMIN->value,
            'is_active' => true,
            'must_change_password' => false,
        ]);
        $logistik = User::factory()->create([
            'username' => 'logistiknotif',
            'role' => UserRole::PENGURUS->value,
            'bidang' => 'logistik', // hanya agenda.manage
            'is_active' => true,
            'must_change_password' => false,
        ]);

        Aspiration::create([
            'tracking_code' => 'ASP-NTF1-0001',
            'category' => 'sosial',
            'subject' => 'Baru',
            'message' => 'Isi aspirasi',
            'status' => 'new',
            'ip_hash' => 'hash1',
        ]);
        Event::create([
            'title' => 'Agenda Draft',
            'slug' => 'agenda-draft',
            'summary' => 'Ringkas',
            'description' => 'Detail',
            'category' => 'rapat',
            'starts_at' => $now->copy()->addDays(3),
            'status' => 'draft',
            'created_by' => $super->id,
        ]);
        Album::create([
            'title' => 'Album Draft',
            'slug' => 'album-draft',
            'status' => 'draft',
            'created_by' => $super->id,
        ]);
        $cat = FinanceCategory::create(['name' => 'Kas', 'type' => 'income', 'sort_order' => 1]);
        FinanceTransaction::create([
            'type' => 'income',
            'category_id' => $cat->id,
            'transaction_date' => '2026-12-20',
            'amount' => 50000,
            'description' => 'Transaksi Draft',
            'status' => 'draft',
            'created_by' => $super->id,
        ]);

        // 2 aktivitas oleh akun lain + 1 aktivitas oleh superadmin sendiri (tidak boleh dihitung)
        DB::table('audit_logs')->insert([
            [
                'user_id' => $admin->id,
                'action' => 'login_success',
                'created_at' => $now->copy()->subHours(2)->utc(),
                'updated_at' => $now->copy()->subHours(2)->utc(),
            ],
            [
                'user_id' => null,
                'action' => 'user_created_cli',
                'created_at' => $now->copy()->subHour()->utc(),
                'updated_at' => $now->copy()->subHour()->utc(),
            ],
            [
                'user_id' => $super->id,
                'action' => 'event_created',
                'created_at' => $now->copy()->subMinutes(10)->utc(),
                'updated_at' => $now->copy()->subMinutes(10)->utc(),
            ],
        ]);

        // Pengurus logistik (hanya agenda.manage) hanya mendapat events_draft=1, lainnya 0
        $this->actingAs($logistik, 'sanctum')
            ->getJson('/api/admin/notifications', $this->headers)
            ->assertStatus(200)
            ->assertExactJson([
                'aspirations_new' => 0,
                'events_draft' => 1,
                'albums_draft' => 0,
                'finance_draft' => 0,
                'activity_unread' => 0,
                'total' => 1,
            ]);

        // Admin biasa mendapat 4 hitungan modul, tetapi activity_unread=0
        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/admin/notifications', $this->headers)
            ->assertStatus(200)
            ->assertExactJson([
                'aspirations_new' => 1,
                'events_draft' => 1,
                'albums_draft' => 1,
                'finance_draft' => 1,
                'activity_unread' => 0,
                'total' => 4,
            ]);

        // Non-superadmin ditolak 403 di activity-seen
        $this->actingAs($admin, 'sanctum')
            ->postJson('/api/admin/notifications/activity-seen', [], $this->headers)
            ->assertStatus(403);
        $this->actingAs($logistik, 'sanctum')
            ->postJson('/api/admin/notifications/activity-seen', [], $this->headers)
            ->assertStatus(403);

        // Superadmin mendapat activity_unread=2 (tidak menghitung aktivitas miliknya sendiri)
        $superRes = $this->actingAs($super, 'sanctum')
            ->getJson('/api/admin/notifications', $this->headers)
            ->assertStatus(200);
        $superRes->assertHeader('Cache-Control', 'no-store, private');
        $superRes->assertExactJson([
            'aspirations_new' => 1,
            'events_draft' => 1,
            'albums_draft' => 1,
            'finance_draft' => 1,
            'activity_unread' => 2,
            'total' => 6,
        ]);

        // activity-seen mereset activity_unread menjadi 0
        $this->actingAs($super, 'sanctum')
            ->postJson('/api/admin/notifications/activity-seen', [], $this->headers)
            ->assertStatus(200);

        $this->actingAs($super, 'sanctum')
            ->getJson('/api/admin/notifications', $this->headers)
            ->assertStatus(200)
            ->assertJson([
                'activity_unread' => 0,
                'total' => 4,
            ]);

        Carbon::setTestNow();
    }
}
