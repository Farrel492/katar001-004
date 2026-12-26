<?php

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class TrackLastSeen
{
    public const REFRESH_INTERVAL_SECONDS = 30;

    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user && ! $request->routeIs('admin.logout') && ! $request->is('api/admin/logout')) {
            $now = now();
            if ($user->last_seen_at === null || $user->last_seen_at->lte($now->copy()->subSeconds(self::REFRESH_INTERVAL_SECONDS))) {
                User::withoutTimestamps(function () use ($user, $now): void {
                    User::whereKey($user->id)->update(['last_seen_at' => $now]);
                });
                $user->last_seen_at = $now;
            }
        }

        return $next($request);
    }
}
