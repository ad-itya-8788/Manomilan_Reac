<?php

namespace App\Http\Middleware;

use App\Support\AuditLogger;
use Closure;
use Illuminate\Http\Request;

class RequireSuperAdmin
{
    public function __construct(private readonly AuditLogger $auditLogger)
    {
    }

    public function handle(Request $request, Closure $next)
    {
        if (! $request->user()?->isSuperAdmin()) {
            $this->auditLogger->log(
                $request->user(),
                'access.denied',
                'system_configuration',
                'API',
                null,
                null,
                [],
                [],
                $request->method() . ' ' . ($request->route()?->uri() ?? $request->path()),
                $request
            );
            return response()->json(['success' => false, 'message' => 'Forbidden.'], 403);
        }

        $key = $request->is('api/system/application*') ? 'application_management' : ($request->is('api/database-master*') ? 'database_master' : null);
        if ($key && \App\Support\SchemaState::hasTable('system_access_settings')) {
            abort_unless($request->user()->hasModulePermission($key, 'view'), 403, 'This management module is disabled.');
        }
        return $next($request);
    }
}
