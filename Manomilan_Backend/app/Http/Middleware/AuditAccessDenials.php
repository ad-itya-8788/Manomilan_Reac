<?php
namespace App\Http\Middleware;

use App\Support\AuditLogger;
use Closure;
use Illuminate\Http\Request;

class AuditAccessDenials
{
    public function handle(Request $request, Closure $next)
    {
        $response = $next($request);
        // Run outside the request transaction so denial records survive rollback.
        if ($response->getStatusCode() === 403 && $request->user()) {
            app(AuditLogger::class)->log($request->user(), 'access.denied', null, 'API', null, null, [], [],
                $request->method().' '.($request->route()?->uri() ?? $request->path()), $request);
        }
        return $response;
    }
}
