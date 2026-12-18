<?php

namespace App\Providers;

use App\Enums\UserRole;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        // Hanya superadmin yang aktif boleh mengelola akun.
        Gate::define('manage-users', function ($user): bool {
            $role = $user->role instanceof \BackedEnum ? $user->role->value : (string) $user->role;
            return $role === 'superadmin' && (bool) $user->is_active;
        });

        $tooMany = function (Request $request, array $headers) {
            $response = response()->json([
                'message' => 'Terlalu banyak percobaan. Coba lagi beberapa saat lagi.',
            ], 429, $headers);

            if ($request->is('api/public/finance*')) {
                $response->headers->set('Cache-Control', 'private, no-store', true);
                $response->headers->set('Vary', 'Cookie', true);
            }

            return $response;
        };

        // Login: 5/menit per username+IP, dan 20/menit per IP.
        RateLimiter::for('admin-login', function (Request $request) use ($tooMany) {
            $username = strtolower(trim((string) $request->input('username')));

            return [
                Limit::perMinute(5)->by($username.'|'.$request->ip())->response($tooMany),
                Limit::perMinute(20)->by($request->ip())->response($tooMany),
            ];
        });

        // Ganti password: 5/menit per pengguna.
        RateLimiter::for('admin-password', function (Request $request) use ($tooMany) {
            return Limit::perMinute(5)
                ->by((string) ($request->user()?->id ?: $request->ip()))
                ->response($tooMany);
        });

        // Endpoint publik: 60/menit per IP.
        RateLimiter::for('public-api', function (Request $request) use ($tooMany) {
            return Limit::perMinute(60)
                ->by($request->ip())
                ->response($tooMany);
        });

        // Pengiriman aspirasi publik: 3/jam dan 10/hari per IP
        RateLimiter::for('public-aspiration-submit', function (Request $request) use ($tooMany) {
            return [
                Limit::perHour(3)->by($request->ip())->response($tooMany),
                Limit::perDay(10)->by($request->ip())->response($tooMany),
            ];
        });

        // Pelacakan aspirasi publik: 20/menit per IP
        RateLimiter::for('public-aspiration-track', function (Request $request) use ($tooMany) {
            return Limit::perMinute(20)
                ->by($request->ip())
                ->response($tooMany);
        });

        // Pembukaan kunci laporan keuangan publik: 5/menit per IP
        RateLimiter::for('public-finance-unlock', function (Request $request) use ($tooMany) {
            return Limit::perMinute(5)
                ->by($request->ip())
                ->response($tooMany);
        });

        // Impor Excel keuangan admin: 10/menit per pengguna
        RateLimiter::for('admin-finance-import', function (Request $request) use ($tooMany) {
            return Limit::perMinute(10)
                ->by((string) ($request->user()?->id ?: $request->ip()))
                ->response($tooMany);
        });
    }
}