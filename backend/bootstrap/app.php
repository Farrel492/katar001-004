<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->alias([
            'admin.active' => \App\Http\Middleware\EnsureAdminActive::class,
            'admin.password_change' => \App\Http\Middleware\ForcePasswordChange::class,
            'permission' => \App\Http\Middleware\EnsureHasPermission::class,
            'track.last_seen' => \App\Http\Middleware\TrackLastSeen::class,
        ]);
        $middleware->statefulApi();
        $middleware->encryptCookies(except: ['katar_finance_access']);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
    })->create();
