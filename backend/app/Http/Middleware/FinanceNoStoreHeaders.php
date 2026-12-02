<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class FinanceNoStoreHeaders
{
    /**
     * Pastikan seluruh respons keuangan publik (200, 403, 422, 429) tidak pernah disimpan cache.
     */
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        $response->headers->set('Cache-Control', 'private, no-store', true);
        $response->headers->set('Vary', 'Cookie', true);

        return $response;
    }
}
