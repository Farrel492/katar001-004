<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Album;
use App\Models\Aspiration;
use App\Models\Event;
use App\Models\FinanceSetting;
use App\Models\FinanceTransaction;
use App\Models\OrganizationDivision;
use App\Models\OrganizationMember;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    private const ACTION_LABELS = [
        'login_success' => 'Berhasil masuk',
        'login_failed' => 'Gagal masuk',
        'logout' => 'Keluar dari panel admin',
        'password_changed' => 'Mengganti kata sandi',
        'admin_login' => 'Masuk ke panel admin',
        'admin_logout' => 'Keluar dari panel admin',
        'admin_password_changed' => 'Mengubah kata sandi',
        'profile_updated' => 'Memperbarui profil organisasi',
        'logo_changed' => 'Mengubah logo organisasi',
        'profile_logo_uploaded' => 'Mengunggah logo organisasi',
        'profile_logo_deleted' => 'Menghapus logo organisasi',
        'member_created' => 'Menambahkan anggota pengurus',
        'member_updated' => 'Memperbarui data pengurus',
        'member_deleted' => 'Menghapus anggota pengurus',
        'member_reordered' => 'Mengatur ulang urutan pengurus',
        'photo_changed' => 'Mengubah foto pengurus',
        'photo_uploaded' => 'Mengunggah foto album',
        'photo_deleted' => 'Menghapus foto album',
        'photo_reordered' => 'Mengatur ulang urutan foto',
        'division_created' => 'Menambahkan divisi organisasi',
        'division_updated' => 'Memperbarui divisi organisasi',
        'division_deleted' => 'Menghapus divisi organisasi',
        'division_reordered' => 'Mengatur ulang urutan divisi',
        'event_created' => 'Membuat agenda baru',
        'event_updated' => 'Memperbarui agenda',
        'event_deleted' => 'Menghapus agenda',
        'event_published' => 'Menerbitkan agenda',
        'event_unpublished' => 'Menarik agenda ke draf',
        'event_cover_uploaded' => 'Mengunggah sampul agenda',
        'event_cover_deleted' => 'Menghapus sampul agenda',
        'album_created' => 'Membuat album galeri baru',
        'album_updated' => 'Memperbarui album galeri',
        'album_deleted' => 'Menghapus album galeri',
        'album_published' => 'Menerbitkan album galeri',
        'album_unpublished' => 'Menarik album ke draf',
        'album_photos_uploaded' => 'Mengunggah foto ke album',
        'album_photo_deleted' => 'Menghapus foto album',
        'album_cover_set' => 'Mengatur sampul album',
        'aspiration_updated' => 'Memperbarui status/tanggapan aspirasi',
        'aspiration_status_changed' => 'Mengubah status aspirasi',
        'aspiration_assigned' => 'Menugaskan aspirasi ke bidang',
        'aspiration_published' => 'Menampilkan aspirasi ke publik',
        'aspiration_unpublished' => 'Menyembunyikan aspirasi dari publik',
        'aspiration_deleted' => 'Menghapus aspirasi',
        'finance_setting_updated' => 'Mengatur saldo awal kas',
        'finance_opening_changed' => 'Mengubah saldo awal kas',
        'finance_public_mode_changed' => 'Mengubah mode tampilan keuangan publik',
        'finance_access_code_changed' => 'Mengubah kode akses keuangan',
        'finance_access_code_regenerated' => 'Membuat kode akses keuangan baru',
        'finance_category_created' => 'Menambahkan kategori keuangan',
        'finance_category_updated' => 'Memperbarui kategori keuangan',
        'finance_category_deleted' => 'Menghapus kategori keuangan',
        'finance_tx_created' => 'Mencatat transaksi kas',
        'finance_tx_updated' => 'Memperbarui transaksi kas',
        'finance_tx_deleted' => 'Menghapus transaksi kas',
        'finance_tx_published' => 'Menerbitkan transaksi kas',
        'finance_tx_unpublished' => 'Menarik transaksi ke draf',
        'finance_tx_corrected' => 'Mencatat koreksi transaksi kas',
        'finance_proof_uploaded' => 'Mengunggah bukti nota transaksi',
        'finance_proof_deleted' => 'Menghapus bukti nota transaksi',
        'finance_proof_changed' => 'Mengubah bukti nota transaksi',
        'finance_exported' => 'Mengekspor laporan kas',
        'finance_imported' => 'Mengimpor transaksi kas',
        'user_created' => 'Membuat akun pengguna baru',
        'user_created_cli' => 'Membuat akun lewat CLI',
        'user_updated' => 'Memperbarui akun pengguna',
        'user_password_reset' => 'Mereset kata sandi pengguna',
        'user_deleted' => 'Menghapus akun pengguna',
    ];

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $jakartaNow = Carbon::now('Asia/Jakarta');
        $monthStart = $jakartaNow->copy()->startOfMonth()->toDateString();
        $monthEnd = $jakartaNow->copy()->endOfMonth()->toDateString();

        $attention = [
            'aspirations_new' => Aspiration::where('status', 'new')->count(),
            'events_draft' => Event::where('status', 'draft')->count(),
            'albums_draft' => Album::where('status', 'draft')->count(),
            'finance_draft' => FinanceTransaction::where('status', 'draft')->count(),
        ];

        $upcomingEvents = Event::query()
            ->where('starts_at', '>=', now())
            ->orderBy('starts_at', 'asc')
            ->limit(3)
            ->get(['id', 'title', 'starts_at', 'status'])
            ->map(fn (Event $ev) => [
                'id' => $ev->id,
                'title' => $ev->title,
                'starts_at' => $ev->starts_at?->toIso8601String(),
                'status' => $ev->status,
            ])
            ->values();

        $incomeMonth = (int) FinanceTransaction::where('status', 'published')
            ->where('type', 'income')
            ->whereBetween('transaction_date', [$monthStart, $monthEnd])
            ->sum('amount');

        $expenseMonth = (int) FinanceTransaction::where('status', 'published')
            ->where('type', 'expense')
            ->whereBetween('transaction_date', [$monthStart, $monthEnd])
            ->sum('amount');

        $rawLastPublished = FinanceTransaction::where('status', 'published')
            ->max('published_at');

        $finance = [
            'balance' => FinanceTransaction::calculateCurrentBalance(),
            'income_month' => $incomeMonth,
            'expense_month' => $expenseMonth,
            'last_published_at' => $rawLastPublished
                ? Carbon::parse($rawLastPublished)->toIso8601String()
                : null,
        ];

        $isSuperadmin = $user->roleString() === 'superadmin';

        $recentActivity = $isSuperadmin
            ? $this->fetchAuditActivities(null, 8)
            : [];

        $myActivity = $this->fetchAuditActivities((int) $user->id, 8);

        $financeSetting = FinanceSetting::query()->first();
        $accessCodeAgeDays = $financeSetting?->access_code_created_at
            ? (int) $financeSetting->access_code_created_at->diffInDays(now())
            : null;

        $sections = [];

        if ($user->hasPermission('agenda.manage')) {
            $sections['agenda'] = [
                'upcoming_count' => Event::where('starts_at', '>=', now())->count(),
                'draft_count' => $attention['events_draft'],
            ];
        }

        if ($user->hasPermission('gallery.manage')) {
            $sections['gallery'] = [
                'albums_by_status' => [
                    'draft' => Album::where('status', 'draft')->count(),
                    'published' => Album::where('status', 'published')->count(),
                ],
            ];
        }

        if ($user->hasPermission('aspiration.manage')) {
            $sections['aspirations'] = [
                'by_status' => [
                    'new' => Aspiration::where('status', 'new')->count(),
                    'read' => Aspiration::where('status', 'read')->count(),
                    'in_progress' => Aspiration::where('status', 'in_progress')->count(),
                    'done' => Aspiration::where('status', 'done')->count(),
                    'rejected' => Aspiration::where('status', 'rejected')->count(),
                    'spam' => Aspiration::where('status', 'spam')->count(),
                ],
                'assigned_to_my_bidang' => $user->bidang
                    ? Aspiration::where('assigned_bidang', $user->bidang)->count()
                    : 0,
            ];
        }

        if ($user->hasPermission('finance.view')) {
            $sections['finance'] = [
                'balance' => $finance['balance'],
                'income_month' => $incomeMonth,
                'expense_month' => $expenseMonth,
                'draft_count' => $attention['finance_draft'],
                'public_mode' => $financeSetting?->public_mode ?? 'code',
                'access_code_age_days' => $accessCodeAgeDays,
            ];
        }

        if ($user->hasPermission('profile.manage')) {
            $sections['profile'] = [
                'visible_members_count' => OrganizationMember::where('is_visible', true)->count(),
                'divisions_count' => OrganizationDivision::count(),
            ];
        }

        if ($user->roleString() === 'superadmin') {
            $recentLogins = User::query()
                ->whereNotNull('last_login_at')
                ->orderByDesc('last_login_at')
                ->limit(5)
                ->get(['id', 'name', 'username', 'role', 'bidang', 'last_login_at'])
                ->map(fn (User $u) => [
                    'id' => $u->id,
                    'name' => $u->name,
                    'username' => $u->username,
                    'role' => $u->roleString(),
                    'bidang_label' => $u->bidangLabel(),
                    'last_login_at' => $u->last_login_at?->toIso8601String(),
                ])
                ->values();

            $systemActivities = DB::table('audit_logs')
                ->leftJoin('users', 'audit_logs.user_id', '=', 'users.id')
                ->select('audit_logs.action', 'audit_logs.created_at', 'users.name as actor_name')
                ->orderByDesc('audit_logs.id')
                ->limit(15)
                ->get()
                ->map(function ($row) {
                    $action = (string) $row->action;

                    return [
                        'action' => $action,
                        'label' => self::ACTION_LABELS[$action] ?? ucfirst(str_replace('_', ' ', $action)),
                        'actor_name' => $row->actor_name ?? 'Sistem',
                        'created_at' => $row->created_at
                            ? Carbon::parse($row->created_at)->toIso8601String()
                            : null,
                    ];
                })
                ->values();

            $sections['system'] = [
                'users_summary' => [
                    'active' => User::where('is_active', true)->count(),
                    'inactive' => User::where('is_active', false)->count(),
                    'must_change_password' => User::where('must_change_password', true)->count(),
                ],
                'recent_logins' => $recentLogins,
                'recent_activities' => $systemActivities,
                'access_code_warning' => $accessCodeAgeDays !== null && $accessCodeAgeDays > 30,
                'access_code_age_days' => $accessCodeAgeDays,
            ];
        }

        return response()->json([
            'attention' => $attention,
            'upcoming_events' => $upcomingEvents,
            'finance' => $finance,
            'recent_activity' => $recentActivity,
            'my_activity' => $myActivity,
            'sections' => $sections,
        ]);
    }

    /**
     * Ambil daftar aktivitas audit (seluruh akun bila $userId null, atau khusus satu user).
     */
    private function fetchAuditActivities(?int $userId, int $limit)
    {
        return DB::table('audit_logs')
            ->leftJoin('users', 'audit_logs.user_id', '=', 'users.id')
            ->when($userId !== null, fn ($q) => $q->where('audit_logs.user_id', $userId))
            ->select('audit_logs.action', 'audit_logs.created_at', 'users.name as actor_name')
            ->orderByDesc('audit_logs.id')
            ->limit($limit)
            ->get()
            ->map(function ($row) {
                $action = (string) $row->action;

                return [
                    'action' => $action,
                    'label_id' => self::ACTION_LABELS[$action] ?? ucfirst(str_replace('_', ' ', $action)),
                    'actor_name' => $row->actor_name ?? 'Sistem',
                    'created_at' => $row->created_at
                        ? Carbon::parse($row->created_at)->toIso8601String()
                        : null,
                ];
            })
            ->values();
    }
}
