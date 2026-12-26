<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\AuditLogger;
use App\Support\AuditActionLabels;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class AuditLogController extends Controller
{
    public function options(): JsonResponse
    {
        $actions = DB::table('audit_logs')
            ->distinct()
            ->pluck('action')
            ->map(function ($action) {
                $key = (string) $action;

                return [
                    'key' => $key,
                    'label' => AuditActionLabels::label($key),
                ];
            })
            ->sortBy('label', SORT_NATURAL | SORT_FLAG_CASE)
            ->values();

        $users = User::withTrashed()
            ->orderBy('name', 'asc')
            ->limit(200)
            ->get(['id', 'name', 'username'])
            ->map(fn (User $u) => [
                'id' => $u->id,
                'name' => $u->name,
                'username' => $u->username,
            ])
            ->values();

        return response()->json([
            'actions' => $actions,
            'users' => $users,
        ]);
    }

    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'from' => ['nullable', 'date_format:Y-m-d'],
            'to' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:from'],
            'user_id' => ['nullable', 'integer', 'min:1'],
            'action' => ['nullable', 'string', 'max:100'],
        ], [
            'from.date_format' => 'Format tanggal awal harus YYYY-MM-DD.',
            'to.date_format' => 'Format tanggal akhir harus YYYY-MM-DD.',
            'to.after_or_equal' => 'Tanggal akhir harus sama atau setelah tanggal awal.',
            'user_id.integer' => 'ID pengguna harus berupa angka bulat.',
            'user_id.min' => 'ID pengguna tidak valid.',
            'action.max' => 'Nama aksi maksimal 100 karakter.',
        ]);

        $query = DB::table('audit_logs')
            ->leftJoin('users', 'audit_logs.user_id', '=', 'users.id')
            ->select(
                'audit_logs.id',
                'audit_logs.user_id',
                'audit_logs.action',
                'audit_logs.ip_address',
                'audit_logs.created_at',
                'users.name as actor_name',
                'users.username as actor_username',
            );

        $appTz = (string) config('app.timezone', 'UTC');

        if (! empty($validated['from'])) {
            $fromUtc = Carbon::createFromFormat('Y-m-d', $validated['from'], 'Asia/Jakarta')
                ->startOfDay()
                ->setTimezone($appTz);
            $query->where('audit_logs.created_at', '>=', $fromUtc);
        }

        if (! empty($validated['to'])) {
            $toUtc = Carbon::createFromFormat('Y-m-d', $validated['to'], 'Asia/Jakarta')
                ->endOfDay()
                ->setTimezone($appTz);
            $query->where('audit_logs.created_at', '<=', $toUtc);
        }

        if (! empty($validated['user_id'])) {
            $query->where('audit_logs.user_id', (int) $validated['user_id']);
        }

        if (! empty($validated['action'])) {
            $query->where('audit_logs.action', $validated['action']);
        }

        $logs = $query->orderByDesc('audit_logs.id')->paginate(25);

        $logs->through(function ($row) {
            $action = (string) $row->action;

            return [
                'id' => (int) $row->id,
                'action' => $action,
                'label_id' => AuditActionLabels::label($action),
                'actor_id' => $row->user_id !== null ? (int) $row->user_id : null,
                'actor_name' => $row->actor_name ?? 'Sistem',
                'actor_username' => $row->actor_username ?? null,
                'ip_address' => $row->ip_address ?? null,
                'created_at' => $row->created_at
                    ? Carbon::parse($row->created_at)->toIso8601String()
                    : null,
            ];
        });

        return response()->json($logs);
    }

    public function purge(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'mode' => ['required', 'string', Rule::in(['all', 'older_than'])],
            'months' => ['nullable', 'required_if:mode,older_than', 'integer', Rule::in([1, 3, 6, 12])],
            'confirm' => ['required', 'string', Rule::in(['HAPUS'])],
        ], [
            'mode.required' => 'Mode penghapusan wajib dipilih.',
            'mode.in' => 'Mode penghapusan hanya boleh all atau older_than.',
            'months.required_if' => 'Batas bulan wajib dipilih untuk mode older_than.',
            'months.integer' => 'Batas bulan harus berupa angka bulat.',
            'months.in' => 'Batas bulan harus 1, 3, 6, atau 12.',
            'confirm.required' => 'Konfirmasi penghapusan wajib diisi.',
            'confirm.in' => 'Konfirmasi harus ditulis persis HAPUS.',
        ]);

        $mode = $validated['mode'];
        $months = $mode === 'older_than' ? (int) $validated['months'] : null;

        if ($mode === 'all') {
            $deleted = (int) DB::table('audit_logs')->delete();
        } else {
            $cutoff = now()->subMonths($months);
            $deleted = (int) DB::table('audit_logs')
                ->where('created_at', '<', $cutoff)
                ->delete();
        }

        AuditLogger::log($request->user(), 'audit_logs_purged', $request, [
            'mode' => $mode,
            'months' => $months,
            'deleted' => $deleted,
        ]);

        return response()->json([
            'deleted' => $deleted,
            'message' => "{$deleted} riwayat aktivitas berhasil dihapus.",
        ]);
    }
}
