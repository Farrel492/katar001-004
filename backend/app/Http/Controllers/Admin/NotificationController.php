<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Album;
use App\Models\Aspiration;
use App\Models\Event;
use App\Models\FinanceTransaction;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class NotificationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        $aspirationsNew = $user->hasPermission('aspiration.manage')
            ? Aspiration::where('status', 'new')->count()
            : 0;

        $eventsDraft = $user->hasPermission('agenda.manage')
            ? Event::where('status', 'draft')->count()
            : 0;

        $albumsDraft = $user->hasPermission('gallery.manage')
            ? Album::where('status', 'draft')->count()
            : 0;

        $financeDraft = ($user->hasPermission('finance.draft') || $user->hasPermission('finance.publish'))
            ? FinanceTransaction::where('status', 'draft')->count()
            : 0;

        $activityUnread = 0;
        if ($user->roleString() === 'superadmin') {
            $since = $user->activity_seen_at ?? now()->subDays(7);
            $activityUnread = (int) DB::table('audit_logs')
                ->where('created_at', '>', $since)
                ->where(function ($q) use ($user): void {
                    $q->whereNull('user_id')
                        ->orWhere('user_id', '!=', $user->id);
                })
                ->count();
        }

        $total = $aspirationsNew + $eventsDraft + $albumsDraft + $financeDraft + $activityUnread;

        return response()->json([
            'aspirations_new' => $aspirationsNew,
            'events_draft' => $eventsDraft,
            'albums_draft' => $albumsDraft,
            'finance_draft' => $financeDraft,
            'activity_unread' => $activityUnread,
            'total' => $total,
        ])->header('Cache-Control', 'private, no-store');
    }

    public function markActivitySeen(Request $request): JsonResponse
    {
        $user = $request->user();
        if ($user->roleString() !== 'superadmin') {
            return response()->json([
                'message' => 'Hanya superadmin yang dapat menandai aktivitas telah dibaca.',
            ], 403);
        }

        $now = now();
        User::withoutTimestamps(function () use ($user, $now): void {
            User::whereKey($user->id)->update(['activity_seen_at' => $now]);
        });
        $user->activity_seen_at = $now;

        return response()->json([
            'message' => 'Aktivitas ditandai telah dibaca.',
        ]);
    }
}
