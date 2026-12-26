<?php

namespace Tests\Feature\Admin;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class AuditLogTest extends TestCase
{
    use RefreshDatabase;

    private User $superadmin;
    private User $admin;
    private User $pengurus;

    protected function setUp(): void
    {
        parent::setUp();

        $this->superadmin = User::factory()->create([
            'name' => 'Superadmin Utama',
            'username' => 'super_' . uniqid(),
            'role' => UserRole::SUPERADMIN->value,
            'is_active' => true,
            'must_change_password' => false,
        ]);

        $this->admin = User::factory()->create([
            'name' => 'Admin Biasa',
            'username' => 'admin_' . uniqid(),
            'role' => UserRole::ADMIN->value,
            'is_active' => true,
            'must_change_password' => false,
        ]);

        $this->pengurus = User::factory()->create([
            'name' => 'Pengurus Humas',
            'username' => 'humas_' . uniqid(),
            'role' => UserRole::PENGURUS->value,
            'bidang' => 'humas',
            'is_active' => true,
            'must_change_password' => false,
        ]);
    }

    public function test_audit_logs_endpoints_require_superadmin(): void
    {
        $this->getJson('/api/admin/audit-logs')->assertStatus(401);
        $this->getJson('/api/admin/audit-logs/options')->assertStatus(401);

        $this->actingAs($this->admin)
            ->getJson('/api/admin/audit-logs')
            ->assertStatus(403);
        $this->actingAs($this->admin)
            ->getJson('/api/admin/audit-logs/options')
            ->assertStatus(403);

        $this->actingAs($this->pengurus)
            ->getJson('/api/admin/audit-logs')
            ->assertStatus(403);
        $this->actingAs($this->pengurus)
            ->getJson('/api/admin/audit-logs/options')
            ->assertStatus(403);
    }

    public function test_superadmin_can_list_filter_and_read_options_without_sensitive_columns(): void
    {
        $deletedUser = User::factory()->create([
            'name' => 'Akun Nonaktif',
            'username' => 'deleted_' . uniqid(),
            'role' => UserRole::ADMIN->value,
            'is_active' => false,
        ]);
        $deletedUser->delete();

        $t1 = Carbon::create(2026, 12, 10, 10, 0, 0, 'Asia/Jakarta')->utc();
        $t2 = Carbon::create(2026, 12, 15, 22, 30, 0, 'Asia/Jakarta')->utc();

        DB::table('audit_logs')->insert([
            [
                'user_id' => $this->admin->id,
                'action' => 'login_success',
                'metadata' => json_encode(['secret' => 'rahasia']),
                'ip_address' => '10.0.0.1',
                'created_at' => $t1,
                'updated_at' => $t1,
            ],
            [
                'user_id' => null,
                'action' => 'user_created_cli',
                'metadata' => json_encode(['token' => 'abc']),
                'ip_address' => null,
                'created_at' => $t2,
                'updated_at' => $t2,
            ],
            [
                'user_id' => $deletedUser->id,
                'action' => 'event_published',
                'metadata' => null,
                'ip_address' => '10.0.0.2',
                'created_at' => $t2,
                'updated_at' => $t2,
            ],
        ]);

        // Options memuat DISTINCT actions (terurut label) dan semua user termasuk soft-deleted
        $optRes = $this->actingAs($this->superadmin)
            ->getJson('/api/admin/audit-logs/options')
            ->assertStatus(200)
            ->assertJsonStructure([
                'actions' => [['key', 'label']],
                'users' => [['id', 'name', 'username']],
            ]);

        $actionKeys = array_column($optRes->json('actions'), 'key');
        $this->assertCount(3, $actionKeys);
        $this->assertContains('login_success', $actionKeys);
        $this->assertContains('user_created_cli', $actionKeys);
        $this->assertContains('event_published', $actionKeys);

        $userIds = array_column($optRes->json('users'), 'id');
        $this->assertContains($deletedUser->id, $userIds);

        // Index paginator 25 per halaman, urut id desc, tanpa metadata & user_agent
        $indexRes = $this->actingAs($this->superadmin)
            ->getJson('/api/admin/audit-logs')
            ->assertStatus(200)
            ->assertJsonPath('per_page', 25)
            ->assertJsonPath('total', 3);

        $items = $indexRes->json('data');
        $this->assertSame('event_published', $items[0]['action']);
        $this->assertSame('Akun Nonaktif', $items[0]['actor_name']);
        $this->assertSame('user_created_cli', $items[1]['action']);
        $this->assertSame('Sistem', $items[1]['actor_name']);
        $this->assertNull($items[1]['actor_id']);

        foreach ($items as $item) {
            $this->assertArrayHasKey('id', $item);
            $this->assertArrayHasKey('action', $item);
            $this->assertArrayHasKey('label_id', $item);
            $this->assertArrayHasKey('actor_id', $item);
            $this->assertArrayHasKey('actor_name', $item);
            $this->assertArrayHasKey('actor_username', $item);
            $this->assertArrayHasKey('ip_address', $item);
            $this->assertArrayHasKey('created_at', $item);
            $this->assertArrayNotHasKey('metadata', $item);
            $this->assertArrayNotHasKey('user_agent', $item);
        }

        // Filter from/to (Asia/Jakarta), user_id, dan action
        $this->actingAs($this->superadmin)
            ->getJson('/api/admin/audit-logs?from=2026-12-15&to=2026-12-15')
            ->assertStatus(200)
            ->assertJsonPath('total', 2);

        $this->actingAs($this->superadmin)
            ->getJson('/api/admin/audit-logs?user_id=' . $this->admin->id . '&action=login_success')
            ->assertStatus(200)
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.action', 'login_success');

        // Validasi 422 bila to < from
        $this->actingAs($this->superadmin)
            ->getJson('/api/admin/audit-logs?from=2026-12-15&to=2026-12-10')
            ->assertStatus(422);
    }

    public function test_purge_audit_logs_command_deletes_old_rows_and_validates_months(): void
    {
        $now = Carbon::create(2026, 12, 19, 10, 0, 0, 'Asia/Jakarta');
        Carbon::setTestNow($now);

        DB::table('audit_logs')->insert([
            [
                'user_id' => $this->superadmin->id,
                'action' => 'old_13m',
                'created_at' => $now->copy()->subMonths(13),
                'updated_at' => $now->copy()->subMonths(13),
            ],
            [
                'user_id' => $this->superadmin->id,
                'action' => 'mid_7m',
                'created_at' => $now->copy()->subMonths(7),
                'updated_at' => $now->copy()->subMonths(7),
            ],
            [
                'user_id' => $this->superadmin->id,
                'action' => 'recent_2m',
                'created_at' => $now->copy()->subMonths(2),
                'updated_at' => $now->copy()->subMonths(2),
            ],
        ]);

        // --months=0 ditolak
        $this->artisan('audit_logs:purge', ['--months' => 0])
            ->assertExitCode(1);
        $this->assertDatabaseCount('audit_logs', 3);

        // Default 12 bulan: hanya > 12 bulan terhapus, < 12 bulan tetap ada
        $this->artisan('audit_logs:purge')
            ->assertExitCode(0);
        $this->assertDatabaseMissing('audit_logs', ['action' => 'old_13m']);
        $this->assertDatabaseHas('audit_logs', ['action' => 'mid_7m']);
        $this->assertDatabaseHas('audit_logs', ['action' => 'recent_2m']);

        // --months=6: baris 7 bulan ikut terhapus, 2 bulan tetap ada
        $this->artisan('audit_logs:purge', ['--months' => 6])
            ->assertExitCode(0);
        $this->assertDatabaseMissing('audit_logs', ['action' => 'mid_7m']);
        $this->assertDatabaseHas('audit_logs', ['action' => 'recent_2m']);

        Carbon::setTestNow();
    }
}
