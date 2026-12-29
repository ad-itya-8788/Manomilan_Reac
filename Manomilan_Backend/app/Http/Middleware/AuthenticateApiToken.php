<?php

namespace App\Http\Middleware;

use App\Models\User;
use App\Support\ApiToken;
use Closure;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Http\Request;

class AuthenticateApiToken
{
    public function handle(Request $request, Closure $next)
    {
        $token = $request->bearerToken();
        $userId = $token ? ApiToken::userId($token) : null;
        $user = $userId ? User::find($userId) : null;

        $status = strtolower(trim((string) $user?->status));
        if (! $user || ! in_array($status, ['active', '1'], true) || $user->blocked_at) {
            throw new AuthenticationException();
        }

        auth()->setUser($user);
        $request->setUserResolver(fn () => $user);
        abort_unless($user->role?->is_active, 403, 'Your assigned role is inactive.');
        if (! $request->is('api/logout')) {
            abort_unless(\App\Support\AccessControl::accountAllowed($user, \App\Support\AccessControl::platform($request)), 403, 'Access to this platform is disabled for your account.');
        }

        if (! $user->is_password_changed) {
            $route = $request->route();
            $allowedRoutes = ['api/change-password', 'api/v1/mobile/change-password', 'api/logout'];

            if (! $route || ! in_array($route->uri(), $allowedRoutes, true)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Change your password before continuing.',
                    'password_change_required' => true,
                ], 403);
            }
        }

        if($user->portal()==='candidate'&&!$request->is('api/logout','api/v1/mobile/config','api/candidate/access-config','api/v1/mobile/programs/*/read','api/v1/mobile/device')){
            $policy=\App\Support\MobilePolicy::current();
            if(!empty($policy['settings']['entries'])){
                $effective=\App\Support\MobilePolicy::effective($user,$policy);
                abort_if($effective['restriction']||$effective['ackRequired'],403,'Check your account notices.');
                $request->attributes->set('mobile.effective',$effective);
            }
        }
        if ($user->portal()==='candidate' && $request->is('api/change-password') && $user->is_password_changed) {
            return app(MobileAccess::class)->handle($request,$next);
        }
        return $next($request);
    }
}
